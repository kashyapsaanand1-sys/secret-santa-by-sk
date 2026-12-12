# Secret Santa by Saanand Kashyap
Static app: HTML/CSS/vanilla JS + Firebase Auth & Firestore. Unzip into your GitHub repo root, push, enable Pages.

## Setup
1. Firebase Console → Authentication → Sign-in method → Email/Password: enable **Email/Password** and **Email link (passwordless)**.
2. Authentication → Settings → Authorized domains → add `<your-username>.github.io`.
3. Firestore Database → create database, then paste the rules below into the Rules tab.
4. Register on the live site, then in Firestore `users/{your uid}` set `role` to `super_admin`.
5. Super admin: sign in normally, click the word "party" or "parties" on the dashboard 7 times within 5 seconds, then enter the Santa Elves Code and your account password. The code is the `ELVES_CODE` constant in `super-admin.js` (default `ELVES2026`); change it before deploying.
6. Dummy accounts use `@example.test` emails and are created through a secondary Firebase Auth instance, so you stay signed in.

Images: put festive images in `./assets/` and link them with relative paths (broken images fall back to a placeholder). A party can also use any image URL as its cover. Light and dark themes are saved in `localStorage`.

## Firestore rules
```
rules_version = '2';
service cloud.firestore {
  match /databases/{db}/documents {
    function admin() { return request.auth != null && get(/databases/$(db)/documents/users/$(request.auth.uid)).data.role == 'super_admin'; }
    function party(p) { return get(/databases/$(db)/documents/parties/$(p)).data; }
    function member(p) { return request.auth != null && request.auth.uid in party(p).memberIds; }
    match /users/{u} {
      allow get: if request.auth != null && (request.auth.uid == u || admin());
      allow list: if admin();
      allow create: if (request.auth.uid == u && request.resource.data.role == 'user') || admin();
      allow update: if (request.auth.uid == u && request.resource.data.role == resource.data.role) || admin();
    }
    match /parties/{p} {
      allow get: if request.auth != null;
      allow list: if admin() || (request.auth != null && request.auth.uid in resource.data.memberIds);
      allow create: if admin() || (request.auth != null && request.resource.data.hostId == request.auth.uid);
      allow update: if admin() || resource.data.hostId == request.auth.uid
        || (request.auth != null && request.resource.data.diff(resource.data).affectedKeys().hasOnly(['members', 'memberIds']));
      match /assign/{s} {
        allow read: if admin() || request.auth.uid == s || party(p).phase == 'revealed';
        allow write: if admin() || (request.auth.uid == party(p).hostId && party(p).phase == 'lobby')
          || (request.auth.uid == s && request.resource.data.to == resource.data.to);
      }
      match /ready/{r} {
        allow read: if admin() || resource.data.to == request.auth.uid;
        allow create: if admin() || member(p);
      }
      match /guesses/{u} {
        allow write: if request.auth.uid == u;
        allow read: if admin() || request.auth.uid == u || party(p).phase == 'revealed';
      }
      match /messages/{m} {
        allow read: if admin() || member(p);
        allow create: if (admin() || member(p)) && request.resource.data.uid == request.auth.uid;
      }
    }
  }
}
```
The group chat query is ordered by `at` on a single field, so no composite index is needed. As before, a technically savvy host could read assignments through the API during the draw; a Cloud Function would make the draw host-blind.
