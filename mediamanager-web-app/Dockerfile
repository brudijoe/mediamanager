# Use an official Node runtime as a parent image for the build.
# Pinned so a rebuilt or new Pi gets the same base images; update on purpose.
FROM node:22.24.0-alpine3.25 AS build

# Set the working directory to /app
WORKDIR /app

# Copy package.json and package-lock.json to the container.
# Copied before the source so the npm ci layer stays cached until the
# dependencies change.
COPY package.json package-lock.json ./
# Install dependencies. The cache mount keeps the npm cache out of the layer.
RUN --mount=type=cache,target=/root/.npm npm ci
# Copy the application source
COPY . .
# Build the application
RUN npm run build

# Use an official nginx image to serve the built frontend
FROM nginx:1.31.11-alpine3.24 AS runtime

# Copy the nginx configuration
COPY nginx.conf /etc/nginx/conf.d/default.conf
# Copy the built application from the build stage
COPY --from=build /app/dist /usr/share/nginx/html

# Expose the frontend port
EXPOSE 80
