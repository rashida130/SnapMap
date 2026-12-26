import { Suspense } from "react";
import { Photographer } from "@/components/profile/Photographer";

type Props = { params: Promise<{ username: string }> };

async function ProfileRoute({ params }: Props) {
  const { username } = await params;
  return <Photographer username={username.toLowerCase()} />;
}

export default function Page({ params }: Props) {
  return (
    <section className="mx-auto max-w-6xl px-5 pt-24 pb-16 sm:px-10 sm:pt-32">
      <Suspense fallback={<p>Loading profile…</p>}>
        <ProfileRoute params={params} />
      </Suspense>
    </section>
  );
}
