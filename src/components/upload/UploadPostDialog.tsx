"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Images, X } from "lucide-react";
import { toast } from "sonner";
import { createPoi, createPost, findNearbyPois } from "@/lib/api";
import { CATEGORIES, DUPLICATE_RADIUS_M, MAX_PHOTOS_PER_POST } from "@/lib/constants";
import { qk } from "@/lib/query-keys";
import type { LatLng, PreparedPhoto } from "@/lib/types";
import { useUiStore, type UploadIntent } from "@/lib/ui-store";
import { LocationPickerMap } from "@/components/map/LocationPickerMap";
import { unwrap } from "@/components/poi/unwrap";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { preparePhoto } from "./prepare-photo";
import { SpotSearch } from "./SpotSearch";

export function UploadPostDialog() {
  const intent = useUiStore(s => s.upload);
  return intent && <Composer intent={intent} />;
}

type Preview = { photo: PreparedPhoto; url: string };
type Target = { id: string; name: string };

function Composer({ intent }: { intent: UploadIntent }) {
  const close = useUiStore(s => s.closeUpload);
  const client = useQueryClient();
  const router = useRouter();
  const [target, setTarget] = useState<Target | null>(intent.mode === "existing" ? intent.poi : null);
  const [creating, setCreating] = useState(intent.mode === "new");
  const [location, setLocation] = useState<LatLng | null>(intent.mode === "new" ? intent.location ?? null : null);
  const [photos, setPhotos] = useState<Preview[]>([]);
  const [error, setError] = useState("");
  const [progress, setProgress] = useState("");
  const [created, setCreated] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState(CATEGORIES[0].value);
  const [separate, setSeparate] = useState(false);

  const nearby = useQuery({
    queryKey: location ? qk.nearby(location) : ["pois", "nearby", null],
    enabled: creating && !!location && !target,
    queryFn: async () => location ? unwrap(await findNearbyPois(location, DUPLICATE_RADIUS_M)) : [],
  });

  function dismiss() {
    photos.forEach(p => URL.revokeObjectURL(p.url));
    close();
  }

  async function addFiles(files: File[]) {
    if (!files.length || progress) return;
    if (photos.length + files.length > MAX_PHOTOS_PER_POST) {
      setError("Choose up to 10 photos per post.");
      return;
    }
    setError("");
    const rejected: string[] = [];
    for (const [index, file] of files.entries()) {
      setProgress(`Preparing ${index + 1} of ${files.length}…`);
      try {
        const photo = await preparePhoto(file);
        const url = URL.createObjectURL(photo.blob);
        setPhotos(previous => [...previous, { photo, url }]);
      } catch {
        rejected.push(file.name);
      }
    }
    if (rejected.length) setError(`Couldn't read ${rejected.join(", ")}. Try JPEG, PNG or WebP.`);
    setProgress("");
  }

  async function publish(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (progress || !photos.length) return;
    const caption = String(new FormData(event.currentTarget).get("caption") ?? "");
    setError("");
    setProgress("Publishing…");
    try {
      let poiId = target?.id;
      if (!poiId) {
        if (!creating || !location || !nearby.isSuccess || nearby.isFetching) return;
        if (nearby.data.length && !separate) return;
        const spot = await createPoi({ name, category, description, location });
        if (!spot.ok) return setError(spot.error.message);
        poiId = spot.data.id;
        setTarget({ id: poiId, name });
        setCreated(true);
        void client.invalidateQueries({ queryKey: ["pois"] });
      }
      const result = await createPost({ poiId, caption, photos: photos.map(p => p.photo) },
        (done, total) => setProgress(done === total ? "Saving post…" : `Uploading ${done + 1} of ${total}…`));
      if (!result.ok) return setError(result.error.message);
      for (const key of ["pois", "poi", "user", "profile", "me"]) {
        void client.invalidateQueries({ queryKey: [key] });
      }
      dismiss();
      toast.success("Photos published");
      router.push(`/?poi=${poiId}`);
    } catch {
      setError("Couldn't confirm publication. Check your connection and profile before retrying.");
    } finally {
      setProgress("");
    }
  }

  const ready = target || (creating && location && nearby.isSuccess && !nearby.isFetching && (!nearby.data.length || separate));
  return (
    <Dialog open onOpenChange={open => { if (!open && !progress) dismiss(); }}>
      <DialogContent className="max-w-xl" hideClose={!!progress} onPointerDownOutside={e => e.preventDefault()}>
        <DialogTitle className="text-2xl">Add photos</DialogTitle>
        <DialogDescription>Share up to 10 photos publicly at one spot.</DialogDescription>
        <form onSubmit={publish} className="mt-5 text-sm">
          <fieldset disabled={!!progress} className="grid min-w-0 gap-4">
            {target ? (
              <div className="rounded-xl bg-muted p-4">
                <strong>{target.name}</strong>
                {created ? <p>Spot created. Your photos still need to be published.</p> :
                  <button className="ml-3 underline" type="button" onClick={() => { setTarget(null); setCreating(false); }}>Change spot</button>}
              </div>
            ) : <>
              <div className="grid grid-cols-2 rounded-full bg-muted p-1">
                {[false, true].map(value => (
                  <button type="button" key={String(value)} aria-pressed={creating === value}
                    className="rounded-full py-2 font-medium aria-pressed:bg-white aria-pressed:shadow-sm"
                    onClick={() => setCreating(value)}>{value ? "New spot" : "Existing spot"}</button>
                ))}
              </div>
              {creating ? <>
                <LocationPickerMap value={location} onChange={point => { setLocation(point); setSeparate(false); }} />
                {location && nearby.isFetching && <p>Checking nearby spots…</p>}
                {nearby.isError && <button type="button" onClick={() => nearby.refetch()}>Nearby search failed. Retry</button>}
                {!!nearby.data?.length && (
                  <div className="rounded-xl bg-muted p-3">
                    <p className="font-semibold">Already here? Choose a nearby spot</p>
                    {nearby.data.map(spot => <button type="button" className="block py-2 underline" key={spot.id}
                      onClick={() => setTarget(spot)}>{spot.name} · {Math.round(spot.distanceM)} m</button>)}
                    <label><input type="checkbox" checked={separate} onChange={e => setSeparate(e.target.checked)} /> This is a different spot</label>
                  </div>
                )}
                <label>Spot name<Input required minLength={2} maxLength={80} value={name} onChange={e => setName(e.target.value)} /></label>
                <label>Category<select className="block h-10 w-full rounded-lg border px-3" value={category}
                  onChange={e => setCategory(CATEGORIES.find(c => c.value === e.target.value)!.value)}>
                  {CATEGORIES.map(c => <option key={c.value} value={c.value}>{c.label}</option>)}
                </select></label>
                <label>Description (optional)<Input maxLength={1000} value={description} onChange={e => setDescription(e.target.value)} /></label>
              </> : <SpotSearch select={setTarget} />}
            </>}
            <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-primary bg-primary/5 p-4 font-medium focus-within:ring-2">
              <Images size={20}/> Choose photos ({photos.length}/10)
              <input className="sr-only" type="file" multiple accept="image/*" onChange={e => {
                const files = Array.from(e.target.files ?? []);
                e.target.value = "";
                void addFiles(files);
              }} />
            </label>
            {!!photos.length && <div className="grid grid-cols-5 gap-2">
              {photos.map(({ url }, i) => <div className="relative" key={url}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img className="aspect-square w-full rounded-lg object-cover" src={url} alt={`Preview ${i + 1}`} />
                <button type="button" aria-label={`Remove photo ${i + 1}`} className="absolute top-1 right-1 rounded-full bg-black/75 p-1 text-white"
                  onClick={() => { URL.revokeObjectURL(url); setPhotos(photos.filter(p => p.url !== url)); }}><X size={15}/></button>
              </div>)}
            </div>}
            <label>Caption (optional)<textarea className="mt-1 block w-full rounded-lg border p-3" name="caption" maxLength={500} /></label>
            {error && <p role="alert" className="text-destructive wrap-anywhere">{error}</p>}
            <Button type="submit" className="h-11 rounded-full" disabled={!ready || !photos.length || !!progress}>
              {progress || "Publish photos"}
            </Button>
          </fieldset>
        </form>
      </DialogContent>
    </Dialog>
  );
}
