# Mrida Living India — Full-Stack Luxury E-Commerce Platform

**Your Vision, Beautifully Curated.**

A complete, production-oriented luxury gifting and customised hamper e-commerce platform for **Mrida Living India** (Bengaluru), built with **React + TypeScript + Vite + Tailwind CSS** on the frontend and **Django 5.2 LTS + Django REST Framework** on the backend.

## Directory Structure

```
mrida-living-india/
├── frontend/          # React 19, TypeScript, Vite, Tailwind CSS, Framer Motion, GSAP, Zustand, TanStack Query, Recharts
├── backend/           # Django 5.2 LTS, DRF, drf-spectacular, Pillow, ReportLab, 14 domain apps
├── docs/              # Architecture, API, Security, Deployment, Admin Guide, Payment Workflow, Database, Testing, Handover
└── README.md
```

## Quick Local Startup

### 1. Backend (Django 5.2 LTS)
```bash
cd backend
python3.12 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
python manage.py migrate
python manage.py seed_demo
python manage.py createsuperuser
python manage.py runserver 8000
```
OpenAPI Swagger docs: `http://localhost:8000/api/v1/docs/`

### 2. Frontend (React + Vite)
```bash
cd frontend
npm install
npm run dev
```
Storefront: `http://localhost:5173/`  
Admin Studio: `http://localhost:5173/admin/login`

## Automated Verification
```bash
# Backend security, checkout, hamper, UPI, COD, and invoice PDF tests
cd backend && .venv/bin/python manage.py test -v 2

# Frontend typecheck and production build
cd frontend && npm run typecheck && npm run build
```

See `docs/DEPLOYMENT.md` for complete **PythonAnywhere** (free-tier compatible, zero Redis/Celery/Docker) and **Vercel** deployment instructions, and `docs/CLIENT_HANDOVER.md` for required client credentials, UPI QR setup, and visual asset replacement.

For a single Ubuntu server deployment, see [`DEPLOYMENT.md`](DEPLOYMENT.md) for the complete **AWS EC2**, PostgreSQL, Nginx, Gunicorn, TLS, backup, update, and monitoring guide.
