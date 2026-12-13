# Use an official Node runtime as a parent image for the build.
# Pinned so a rebuilt or new Pi gets the same base image; update on purpose.
FROM node:22.24.0-alpine3.25 AS build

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
FROM node:22.24.0-alpine3.25 AS runtime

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

# Run the application as the non-root node user
USER node

# Expose the backend port
EXPOSE 3000

# Run the backend server
CMD ["node", "dist/index.js"]
