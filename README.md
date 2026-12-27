# SportsHub Server

Express 5 REST API for [SportsHub](https://github.com/redoy49/sportshub), a single sports club management and court booking app. It connects to MongoDB Atlas, verifies Firebase ID tokens with `firebase-admin`, and creates Stripe payment intents for approved bookings.

Production base URL: `https://sportshub-nine.vercel.app`

## Folder layout

```text
sportshub-server/
├── index.js                         # Express app entry point (Vercel and local)
├── seed.js                          # Resets sample courts, coupons, and announcements
├── vercel.json                      # Points all requests to index.js
├── .env.example                     # Lists required environment variables
└── src/
    ├── config/
    │   ├── db.js                    # Cached MongoDB client and collection helper
    │   ├── firebase.js              # Single-init Firebase Admin setup
    │   └── stripe.js                # Stripe SDK instance
    ├── middleware/
    │   └── auth.js                  # verifyToken and verifyRole guards
    └── routes/
        ├── users.routes.js          # /users and /members
        ├── courts.routes.js         # /courts CRUD
        ├── bookings.routes.js       # /bookings workflow
        ├── coupons.routes.js        # /coupons CRUD (with description)
        ├── announcements.routes.js  # /announcements CRUD
        └── payments.routes.js       # Stripe intent, save-payment, and history
```

## API routes

| Group | Endpoints | Auth |
| --- | --- | --- |
| Users | `POST /users`, `GET /users/email/:email`, `GET /users/:email/role` | Public |
| Users (me) | `PATCH /users/me` | Token |
| Users (admin) | `GET /users`, `GET /members`, `DELETE /members/:id` | Token + admin |
| Courts | `GET /courts` (public), `POST/PATCH/DELETE /courts` | Token + admin for writes |
| Bookings | `POST /bookings`, `GET /bookings/pending`, `GET /bookings/approved`, `GET /bookings/confirmed`, `PATCH /bookings/confirm/:id`, `DELETE /bookings/:id` | Token |
| Bookings (admin) | `GET /bookings`, `PATCH /bookings/approve/:id`, `PATCH /bookings/reject/:id` | Token + admin |
| Coupons | `GET /coupons` (public), `POST/PATCH/DELETE /coupons` | Token + admin for writes |
| Announcements | `GET /announcements` (token), `POST/PATCH/DELETE /announcements` | Token + admin for writes |
| Payments | `POST /create-payment-intent`, `POST /save-payment` (token), `GET /payments` | Token + member for history |

Approving a booking upgrades the user's role from `user` to `member` if they are not already a member or admin.

`POST /users` backfills missing or placeholder names and Google profile photo URLs on existing records. It also assigns `admin` to `superadmin@gmail.com` by default. Passwords are stored in Firebase Authentication, not in MongoDB.

## Local setup

```bash
git clone https://github.com/redoy49/sportshub-server.git
cd sportshub-server
npm install
```

Copy `.env.example` to `.env` and fill in your values:

```env
PORT=3000
MONGODB_URI=your_mongodb_connection_string
STRIPE_SECRET_KEY=your_stripe_secret_key
```

Place your Firebase service account file at `athletohub-firebase-adminsdk.json` (already ignored by Git).

```bash
npm run dev      # run locally with nodemon
npm start        # run with node
```

## Seeding sample data

`seed.js` wipes `courts`, `coupons`, and `announcements`, then inserts sample records for Narsingdi Sports Club. It leaves `users` alone unless you pass `--reset-users`, which keeps the Super Admin account (`superadmin@gmail.com`).

```bash
npm run seed                          # replace courts, coupons, announcements
node seed.js --reset-bookings         # also clear bookings and payments
node seed.js --reset-users            # reset users and seed Super Admin
```

## Deploying on Vercel

`vercel.json` routes every path to `index.js`, which exports the Express app without calling `app.listen` in production. Add `MONGODB_URI`, `STRIPE_SECRET_KEY`, and `FIREBASE_SERVICE_ACCOUNT` (JSON or base64-encoded service account key) in the Vercel project settings before deploying.
