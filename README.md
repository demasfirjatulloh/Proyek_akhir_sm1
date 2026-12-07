# Proyek_akhir_sm1
## ddp1 kelompok 5 rai

## E2E Harness (mock-only)

- Playwright E2E menggunakan browser mock API (`page.route` pada `/api/v1/**`); tidak ada backend nyata.
- 40/40 adalah hasil mock-backed UI runtime verification (20 test x 2 project).
- Bukan integration test.
- Tidak membuktikan kompatibilitas backend produksi.
- Jangan mengarahkan `VITE_API_BASE_URL` ke backend nyata ketika menjalankan harness ini.
