# Secret Santa by Saanand Kashyap
Static app: HTML/CSS/vanilla JS + Firebase Auth & Firestore. Unzip into your GitHub repo root, push, enable Pages.

## Setup
1. Firebase Console → Authentication → Sign-in method → Email/Password: enable **Email/Password** and **Email link (passwordless)**.
2. Authentication → Settings → Authorized domains → add `<your-username>.github.io`.
3. Firestore Database → create database, then paste the rules below into the Rules tab.
4. Register on the live site, then in Firestore `users/{your uid}` set `role` to `super_admin`.
5. Admin access: click the "Secret Santa" logo 9 times within 5 seconds.

## Firestore rules
```
rules_version = '2';
service cloud.firestore {
  match /databases/{db}/documents {
    function admin() { return get(/databases/$(db)/documents/users/$(request.auth.uid)).data.role == 'super_admin'; }
    function party(p) { return get(/databases/$(db)/documents/parties/$(p)).data; }
    match /users/{u} {
      allow read: if request.auth != null && (request.auth.uid == u || admin());
      allow create: if request.auth.uid == u && request.resource.data.role == 'user';
      allow update: if request.auth.uid == u && request.resource.data.role == resource.data.role || admin();
    }
    match /parties/{p} {
      allow get: if request.auth != null;
      allow list: if admin();
      allow create: if request.auth != null && request.resource.data.hostId == request.auth.uid;
      allow update: if admin() || resource.data.hostId == request.auth.uid
        || (request.auth != null && request.resource.data.diff(resource.data).affectedKeys().hasOnly(['members']));
      match /assign/{s} {
        allow read: if request.auth.uid == s || admin() || party(p).phase == 'revealed';
        allow create, update: if admin() || (request.auth.uid == party(p).hostId && party(p).phase == 'lobby') || (request.auth.uid == s && request.resource.data.to == resource.data.to);
      }
      match /ready/{r} {
        allow read: if resource.data.to == request.auth.uid || admin();
        allow create: if request.auth != null;
      }
      match /guesses/{u} {
        allow write: if request.auth.uid == u;
        allow read: if request.auth.uid == u || admin() || party(p).phase == 'revealed';
      }
    }
  }
}
```
Note: the host's draw writes assignments to other users' docs, which the rules allow only during `lobby`. The host can technically read them via the console/API; for a strictly host-blind draw, move the draw to a Cloud Function.
