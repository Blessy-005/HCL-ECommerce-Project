FROM node:22-alpine AS build
WORKDIR /app

COPY Frontend/ecommerce-ui/package.json Frontend/ecommerce-ui/package-lock.json ./
RUN npm ci

COPY Frontend/ecommerce-ui/ ./
RUN npx ng build --configuration=production

FROM nginxinc/nginx-unprivileged:1.27-alpine AS runtime
COPY Frontend/ecommerce-ui/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist/ecommerce-ui/browser /usr/share/nginx/html

EXPOSE 8080
CMD ["nginx", "-g", "daemon off;"]
