# Stage 1: Build stage
FROM node:20-alpine AS build
WORKDIR /app

# Build arguments for Vite environment variables
ARG VITE_AUTH_API_URL=http://localhost:8081
ARG VITE_TRACKER_API_URL=http://localhost:8082

ENV VITE_AUTH_API_URL=$VITE_AUTH_API_URL
ENV VITE_TRACKER_API_URL=$VITE_TRACKER_API_URL

COPY package.json package-lock.json* ./
RUN npm ci

COPY . .
RUN npm run build

# Stage 2: Production Nginx stage
FROM nginx:alpine
WORKDIR /usr/share/nginx/html

# Clean default nginx files
RUN rm -rf ./*

# Copy built artifacts from Stage 1
COPY --from=build /app/dist .
COPY nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
