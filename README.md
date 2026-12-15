# Solvera Retail Mobile

React Native app scaffold built with Expo Router and JavaScript. The first milestone includes login, shop-owner registration, authenticated session restore, and a themed startup screen. The theme follows the device light/dark setting and uses the tokens from `shopPilot/src/index.css`.

## Start

1. Install Node.js LTS and Android Studio (Android emulator) or Xcode (iOS simulator).
2. Install app packages with `npm install`.
3. Copy `.env.example` to `.env` and set the API URL for your device:
   - Android emulator: `http://10.0.2.2:8000/api`
   - iOS simulator: `http://127.0.0.1:8000/api`
   - Physical phone: `http://YOUR_PC_LAN_IP:8000/api` (phone and PC must share Wi-Fi)
4. Start Laravel from `ShopHelper` with `php artisan serve --host=0.0.0.0` and allow the port through Windows Firewall for your private network.
5. Run `npx expo start`; open the QR code in Expo Go or launch an emulator.

## Preview on a PC browser

Run `npm run web -- --port 8090`, then open `http://localhost:8090`. This uses React Native Web to preview the same routes and theme in a desktop browser. Keep Laravel running on port 8000 for login and registration.

The Laravel login endpoints are `/api/login` and `/api/shop-owner/register`; authenticated user and logout endpoints are under `/api/v1`. Access tokens are stored using Expo SecureStore. Staff accounts are created by a shop owner in the web app, so mobile registration is owner-only, matching the API.

## Structure

- `app/` — Expo Router routes and auth gates
- `src/contexts/AuthContext.js` — session lifecycle and role context
- `src/services/api.js` — Laravel API client
- `src/theme.js` — light/dark Solvera palette
- `src/components/` — reusable inputs and buttons

The home screen is an authenticated placeholder. POS, offline catalog storage, and sale reconciliation have not been ported yet.
