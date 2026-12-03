import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import paymentRouter from "./store.js";
import rateLimit from "express-rate-limit";
import {getCMSRedirects} from "./CMS.js";

const app = express();
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const redirects = await getCMSRedirects();


app.set("trust proxy", 1) // Trust the first proxy (if behind one, e.g., in production)
// Rate limit 3000 requests per minute
app.use(rateLimit({
    windowMs: 60 * 1000,
    max: 3000,
    message: "We know you love Ro/Box, but you've sent too many requests. Please try again later.",
    handler: (req, res, _, options) => {
        console.log(`${req.ip} was rate limited.`);
        res.status(options.statusCode).send(options.message);
    }
}));

// API rate limit of 70 requests/min
const apiRateLimit = rateLimit({
    windowMs: 60 * 1000,
    max: 70,
    message: "We know you love Ro/Box, but you've sent too many requests. Please try again later.",
    handler: (req, res, _, options) => {
        console.log(`${req.ip} was rate limited.`);
        res.status(options.statusCode).send(options.message);
    }
});

app.use("/api/store", apiRateLimit, paymentRouter);
app.use(express.json());

const websiteDir = path.resolve(__dirname, '../website');
const path404 = path.join(websiteDir, '404.html');
app.get("/api/redirect/:slug", async (req, res) => {
    const { slug } = req.params;
    const redirect = redirects.find((r) => r.slug === slug);
    if (!redirect) {
        return res.status(404).json({ error: "Redirect not found" });
    }
    res.redirect(`${process.env.CMS_URL}${redirect.destination.url}`);
});
app.use("/", express.static(websiteDir));
app.use("/public", express.static(websiteDir + "/public", {
    setHeaders: (res, filePath) => {
        if (path.basename(filePath) === 'latest.pdf') {
                res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');
                res.setHeader('Pragma', 'no-cache');
                res.setHeader('Expires', '0');
            }
        }
}));

// Redirect /student and /student/* to homepage
app.get(/^\/student(?:\/(.*))?$/, (req, res) => {
    // 301 indicates the resource has moved permanently
    res.redirect(301, '/'); 
});

app.get('*', (_, res) => {
    res.sendFile(path404);
});

app.use((_, res) => {
    res.status(404).sendFile(path404);
});


// Bind to loopback by default: only the reverse proxy (Caddy) should reach the app.
const HOST = process.env.HOST ?? '127.0.0.1';
const PORT = Number(process.env.PORT ?? process.env.WEBSITE_PORT ?? 3000);
app.listen(PORT, HOST, function () {
    console.log(`Ro/Box website listening on http://${HOST}:${PORT}\n`);
});
