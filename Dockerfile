FROM node:24-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY build.mjs tsconfig.json ./
COPY src ./src
COPY examples/*.pinraft ./examples/
RUN npm run build
FROM node:24-alpine
WORKDIR /app
COPY serve.mjs ./
COPY --from=build /app/dist ./dist
ENV HOST=0.0.0.0
USER node
EXPOSE 4100
CMD ["node", "serve.mjs"]
