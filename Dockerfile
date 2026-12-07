FROM node:24-alpine
WORKDIR /app
COPY server.js power-laces.svg ./
USER node
CMD ["node", "server.js"]
