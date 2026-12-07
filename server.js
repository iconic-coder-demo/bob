// Bob: backend system of record for products, customers, carts and orders.
const http = require("node:http");

const products = {
  "TESTPRODUCT-1111": { sku: "TESTPRODUCT-1111", name: "Test Product 1", brand: "SoCool", price: 21, image: "/p/socool-6695-100000009-1.jpg" },
};
const carts = new Map();
const orders = new Map();
let nextOrder = 100000001;

const json = (res, status, body) => {
  res.writeHead(status, { "content-type": "application/json" });
  res.end(JSON.stringify(body));
};
const readBody = (req) => new Promise((resolve) => {
  let data = "";
  req.on("data", (c) => (data += c));
  req.on("end", () => resolve(data ? JSON.parse(data) : {}));
});
const cartView = (id) => {
  const items = (carts.get(id) ?? []).map(({ sku, quantity }) => ({ ...products[sku], quantity, total_price: products[sku].price * quantity }));
  return { customer_id: id, items, total: items.reduce((sum, i) => sum + i.total_price, 0) };
};

const routes = [
  ["GET", /^\/health$/, (req, res) => json(res, 200, { status: "ok" })],
  ["GET", /^\/v1\/products\/([^/]+)$/, (req, res, [sku]) => products[sku] ? json(res, 200, products[sku]) : json(res, 404, { error: "not found" })],
  ["GET", /^\/v1\/customers\/([^/]+)$/, (req, res, [id]) => json(res, 200, { id, first_name: "Marty", last_name: "McFly", email: "test@example.com", address: "123 Fake St, Sydney NSW 2000" })],
  ["GET", /^\/v1\/carts\/([^/]+)$/, (req, res, [id]) => json(res, 200, cartView(id))],
  ["POST", /^\/v1\/carts\/([^/]+)\/items$/, async (req, res, [id]) => {
    const { sku } = await readBody(req);
    if (!products[sku]) return json(res, 404, { error: "unknown sku" });
    const items = carts.get(id) ?? [];
    const item = items.find((i) => i.sku === sku);
    item ? item.quantity++ : items.push({ sku, quantity: 1 });
    carts.set(id, items);
    json(res, 200, cartView(id));
  }],
  ["POST", /^\/v1\/orders$/, async (req, res) => {
    const { customer_id } = await readBody(req);
    const cart = cartView(customer_id);
    if (!cart.items.length) return json(res, 422, { error: "cart is empty" });
    const order = { order_number: String(nextOrder++), status: "paid", ...cart };
    orders.set(order.order_number, order);
    carts.delete(customer_id);
    json(res, 201, order);
  }],
  ["GET", /^\/v1\/orders\/([^/]+)$/, (req, res, [n]) => orders.has(n) ? json(res, 200, orders.get(n)) : json(res, 404, { error: "not found" })],
  ["GET", /^\/p\/.+\.jpg$/, (req, res) => {
    res.writeHead(200, { "content-type": "image/svg+xml" });
    res.end('<svg xmlns="http://www.w3.org/2000/svg" width="300" height="375"><rect width="100%" height="100%" fill="#fff"/><rect x="20" y="20" width="40" height="40" fill="#8e4f9c"/><rect x="240" y="20" width="40" height="40" fill="#8e4f9c"/><rect x="80" y="100" width="40" height="40" fill="#8e4f9c"/><rect x="130" y="100" width="40" height="40" fill="#8e4f9c"/><rect x="180" y="100" width="40" height="40" fill="#8e4f9c"/><rect x="80" y="150" width="40" height="40" fill="#8e4f9c"/><rect x="180" y="150" width="40" height="40" fill="#8e4f9c"/><rect y="290" width="300" height="85" fill="#1d1b26"/><rect y="284" width="300" height="6" fill="#8e4f9c"/><text x="150" y="345" text-anchor="middle" fill="#fff" font-family="monospace" font-size="34">TEST 1</text></svg>');
  }],
];

http.createServer(async (req, res) => {
  const path = new URL(req.url, "http://bob").pathname;
  for (const [method, pattern, handler] of routes) {
    const match = req.method === method && path.match(pattern);
    if (match) return handler(req, res, match.slice(1));
  }
  json(res, 404, { error: "not found" });
}).listen(8080, () => console.log("bob-api listening on 8080"));
