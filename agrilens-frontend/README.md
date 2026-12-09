# AgriLens frontend

Run `npm ci` and `npm run dev` in this directory. The frontend opens at
`http://localhost:3000` and uses `http://localhost:3001` for the API by
default. To use another API locally, copy `.env.example` to `.env.local`
and set `NEXT_PUBLIC_API_BASE_URL`.

## Netlify deployment

1. Deploy the Express app in `../agrilens-backend` to a Node.js host with a
   persistent directory for `agrilens-backend/uploads`. Configure
   `NODE_ENV=production`, `MONGODB_URI`, and a private, randomly generated
   `JWT_SECRET`. Verify that the API root is publicly reachable over HTTPS.
2. Import this repository in Netlify. Its root `netlify.toml` sets the base
   to `agrilens-frontend`, builds with Node 24 and webpack, and publishes
   `.next`. Netlify applies its Next.js adapter at build time.
3. In Netlify's environment variables, set `NEXT_PUBLIC_API_BASE_URL` to
   the public HTTPS origin of the Express app, such as
   `https://api.example.com`. Include the Builds scope and every deploy
   context that needs the API. Redeploy after changing the value. Keep
   `MONGODB_URI` and `JWT_SECRET` on the backend host.
4. Use the `Dhrubo` branch for a branch deploy or deploy preview. Check
   the home page, map, marketplace, and sign-in against the intended API
   before enabling a production deploy.

The frontend uses Inter. The overview photo is a generated illustration
of a rice-growing landscape in Bangladesh.
