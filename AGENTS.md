# Architecture rules

- Keep administrative profile saving separate from self-managed student/owner onboarding so privileged accounts never attempt student-only writes.
- Reuse the created property identifier on upload retries and remove failed attempt uploads so partial submissions cannot create duplicate listings or orphaned files.
- Preserve the existing visual design while allowing long user-authored content to wrap within grid and flex tracks.
- Keep live QA records explicitly labelled, isolated, and removed after verification; never expose test credentials in project files or reports.
