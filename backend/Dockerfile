# Codivia tool API (AWS ECS). Settings come from AWS Secrets Manager, never from a .env in the image.
FROM node:24-slim
ENV NODE_ENV=production PORT=8080
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY src ./src
USER node
EXPOSE 8080
CMD ["node", "src/index.js"]
