FROM node:24-alpine AS build
WORKDIR /workspace
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
ARG VITE_WEB_AGENT=false
RUN VITE_WEB_AGENT=$VITE_WEB_AGENT npm run build

FROM nginx:stable-alpine
COPY dist-nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /workspace/dist /usr/share/nginx/html
EXPOSE 80
