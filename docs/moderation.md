# Reviewing post reports

Run the reporting migration once after the existing schema migrations. The reporting RPC uses the signed-in account. Only one report per account per post is recorded. Anonymous profile reads are limited to id, username, display name and avatar path. Public post photos and avatars remain public. Mock mode only previews the form.

## Administrator workflow

1. In Supabase Table Editor open post_reports and filter on pending. Treat details as untrusted private text. Never follow links in a report. Keep the dashboard and reporter identities off the projector.
2. Match post_id to posts.id and review its caption and associated post_photos. A null post_id means the post was already deleted. For a false alarm set status to dismissed.
3. For a confirmed violation, record the exact post_photos.storage_path values privately. With project authorization remove only the offending post via Table Editor and its matching objects via Storage → post-photos. Deleting the post cascades its photo rows and clears the report post_id. Verify the gallery and storage, then mark the report removed. Changing status alone never removes a post.
4. Limit dashboard access to trusted reviewers. Establish a retention period for reports. Never put administrator credentials in the app.

## Acceptance test

Use two disposable accounts. Post with A, report with B, repeat and confirm one pending row. Check the author sees Edit and guests see neither action. Verify guest photos still load, guest profile URLs redirect and members can view profiles. Dismiss the test report. Verify anonymous bio and created_at reads are rejected.
