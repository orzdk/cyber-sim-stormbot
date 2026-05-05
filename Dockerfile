FROM node:20-alpine

WORKDIR /app

COPY package.json ./
RUN npm install --omit=dev || true

COPY cards.json ./
COPY e-bot.js ./
COPY e-bot-cards.js ./
COPY e-bot-network.js ./

ENV NODE_ENV=production
ENV PORT=8080
EXPOSE 8080

CMD ["node", "e-bot.js"]
