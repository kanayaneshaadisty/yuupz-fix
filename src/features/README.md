# Feature modules

Keep feature UI, schemas, and feature-specific types together; put database
access and business rules in the corresponding `src/server` module. Keep
`src/app` focused on route composition and HTTP adapters. LMS CN is the
functional reference; see `docs/IMPLEMENTATION_TRACKER.md` for the parity
inventory and delivery status.

The learning-workbook feature owns XLSX templates, course exports, import
validation, and the teacher materials panel. Database authorization and
transactional writes stay under `src/server/learning-workbooks`.
