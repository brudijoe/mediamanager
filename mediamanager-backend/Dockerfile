# Use an official Node runtime as a parent image for the build.
# Pinned so a rebuilt or new Pi gets the same base image; update on purpose.
FROM node:26.15.0-alpine3.25 AS build

# Set the working directory to /app
WORKDIR /app

# Copy package.json and package-lock.json to the container.
# Copied before the source so the npm ci layer stays cached until the
# dependencies change.
COPY package.json package-lock.json ./
# Install dependencies. The cache mount keeps the npm cache out of the layer.
RUN --mount=type=cache,target=/root/.npm npm ci

# Copy the TypeScript configuration and application source
COPY tsconfig.json ./
COPY src ./src
# Build the application
RUN npm run build

# Use an official Node runtime as a parent image for production
FROM node:26.15.0-alpine3.25 AS runtime

# Set the production environment and working directory
ENV NODE_ENV=production
WORKDIR /app

# Copy package manifests and install production dependencies.
# The cache mount keeps the npm cache out of the image.
COPY package.json package-lock.json ./
RUN --mount=type=cache,target=/root/.npm npm ci --omit=dev

# Copy the built application from the build stage
COPY --from=build /app/dist ./dist
# The backend applies these migrations at startup (src/db/migrate.ts).
COPY drizzle ./drizzle

# Member and channel pictures (src/lib/images.ts). On the Pi this folder is a
# Docker volume; created here and owned by node, so a new volume takes over
# the owner and the backend can write to it.
ENV IMAGES_DIR=/app/data/images
RUN mkdir -p /app/data/images && chown -R node:node /app/data

# The commit this image was built from (docker-images.yml), shown on the System
# page. Declared this late, so a new commit does not invalidate the cached layers.
ARG COMMIT=""
ENV APP_COMMIT=$COMMIT

# Run the application as the non-root node user
USER node

# Expose the backend port
EXPOSE 3000

# Run the backend server
CMD ["node", "dist/index.js"]
