FROM node:22-alpine AS builder

WORKDIR /app

# Copy dependency definitions
COPY package*.json ./
COPY prisma ./prisma/

# Install dependencies (including dev for building)
RUN npm ci

# Copy the rest of the application
COPY . .

# Generate Prisma Client and build the NestJS application
RUN npx prisma generate
RUN npm run build

# ---
# Production Stage
# ---
FROM node:22-alpine AS production

WORKDIR /app

# Copy dependency definitions and prisma schema
COPY package*.json ./
COPY prisma ./prisma/

# Install only production dependencies
RUN npm ci --omit=dev

# Generate Prisma Client (needed by Prisma inside dist)
RUN npx prisma generate

# Copy built assets
COPY --from=builder /app/dist ./dist

# Copy startup script
COPY docker-entrypoint.sh .
RUN chmod +x docker-entrypoint.sh

# Expose API port
EXPOSE 3001

# Start the application
ENTRYPOINT ["./docker-entrypoint.sh"]
