---
title: Deployment Docker & GitHub Actions (GHCR + VPS SSH)
created: 2026-12-02
updated: 2026-12-02
tags:
  - nusalife
  - deployment
  - docker
  - github-actions
status: active
---

# Deployment Docker & GitHub Actions — NusaLife

Kembali ke [[00-Home]]. Terkait: [[Tech-Stack-and-Multiplayer]], [[Roadmap-MVP]].

## 1. Arsitektur Container Tunggal
- **Image Base:** `node:24-alpine` (multi-stage build: stage `builder` mengompilasi `shared`, `server`, dan `client`; stage `runner` menjalankan produksi tanpa `devDependencies`).
- **Single-Server Production:** `apps/server` melayani hasil build `Three.js` (`apps/client/dist`) lewat `@fastify/static`, sekaligus API `/api/*` dan WebSocket `/ws` pada 1 port (`3001` internal container).
- **Persistensi Data:** Database `node:sqlite` disimpan di `/data/nusalife.db` dengan Docker named volume `nusalife_data:/data`.
- **Port Default VPS:** **`3002`** (agar tidak bentrok dengan `3000` `tebak-gambar`, `3001` `step-100-3d`, dan `8080` `virtual-office`).

## 2. Alur GitHub Actions (`.github/workflows/deploy.yml`)
1. **`build-and-push`:**
   - Menjalankan `npm ci && npm run build && npm run typecheck`.
   - Build Docker image dan push ke GitHub Container Registry (`ghcr.io/syamban14/nusalife:latest` dan tag `sha-*`).
2. **`deploy-server`:**
   - Memeriksa apakah secret `VPS_HOST` dan `VPS_SSH_KEY` sudah diisi.
   - Jika terisi, login ke GHCR di VPS, menyiapkan `.env` + `docker-compose.yml` di `~/nusalife`, menarik image terbaru (`docker compose pull`), menyalakan container, memverifikasi hak tulis `/data`, dan mengecek endpoint `/api/health`.

## 3. Repository Secrets GitHub yang Diperlukan
Tambahkan di **GitHub Repo Settings → Secrets and variables → Actions**:
- `VPS_HOST` *(wajib untuk auto-deploy)* — IP/domain server VPS
- `VPS_USERNAME` *(disarankan, default `root`)* — user SSH VPS
- `VPS_SSH_KEY` *(wajib untuk auto-deploy)* — Private Key SSH
- `VPS_PORT` *(opsional, default `22`)*
- `APP_PORT` *(opsional, default `3002`)*
- `DEPLOY_PATH` *(opsional, default `~/nusalife`)*
- `JWT_SECRET` *(opsional; di-generate acak otomatis di VPS bila kosong)*
- `GHCR_TOKEN` *(opsional bila image GHCR bersifat private)*
