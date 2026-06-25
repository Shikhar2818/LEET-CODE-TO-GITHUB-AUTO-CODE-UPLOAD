# Frontend container — see docs/FEATURES.md Feature 26
FROM node:22-alpine AS build

WORKDIR /app

COPY shared/ ./shared/
COPY frontend/package.json frontend/
RUN cd frontend && npm install

COPY frontend/ ./frontend/
RUN cd frontend && npm run build

FROM nginx:alpine
COPY --from=build /app/frontend/dist /usr/share/nginx/html
EXPOSE 80
