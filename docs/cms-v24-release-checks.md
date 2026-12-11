# CMS v2.4 release candidate

Development branch: feature/admin-cms-v2.4. Production main and live database unchanged.

## Scope
- Dashboard, panel navigation, scoped responsive controls, visible primary action.
- Dependency-free native rich editor (contenteditable and browser editing commands), text/paragraph formatting, links, tables, image paste/insert, four image widths, preview, drafts and unsaved-change warning.
- Search and pagination, trash/restore, title-confirmed permanent deletion with retry lock, member approval.
- Existing private attachments, staged upload and transactionally activated metadata, logical attachment removal, inline and responsive article images.
- Additive SQL in db/admin-cms-v24.sql; preserve existing body as search text and fallback.

## Executed checks
- PASS — admin.js syntax
- PASS — rich-content.js syntax
- PASS — article.js syntax
- PASS — backend.js syntax
- PASS — admin DOM ids present
- PASS — primary button override
- PASS — soft-delete RLS
- PASS — staged attachments
- PASS — transactional save
- PASS — private image access
- PASS — rich renderer allowlist
- PASS — public listing excludes trash

## Release gate: BLOCKED
- Actual browser interactions and computed styles at 360/390/768/1280/1440 widths not tested in this revision.
- SQL migration not executed or integration-tested; validate in staging, including grants/RLS and private Storage access for anon/member/admin, old text posts, pending/deleted attachments, rollback and concurrent editing.
- Native editing commands require browser compatibility verification, especially Android selection/undo and table behavior. No Quill dependency introduced.
- Confirm file deletion/retry, orphan upload cleanup, trash restore/permanent delete on test data, and attachment previews across browsers before merge.
- Apply migration before or in coordination with frontend deployment; old clients must be considered. Review existing orphan objects before tightening storage policy. No production data deletion performed.
