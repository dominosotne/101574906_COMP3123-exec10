# React Redux and JWT App

Alikhan Zhilkibayev  
Student ID: 101574906

## About the project

I made a small task manager called StudyDesk to practice React Redux and JWT authentication.

The user can sign in, add tasks, mark them as completed, delete them, and filter the list. I also added panels that show the Redux state, recent actions, and JWT information.

## Technologies used

- React
- Redux Toolkit
- React Redux
- Node.js and Express
- JSON Web Token
- Vite

## How to run

Install the packages:

npm install

Start the application:

npm run dev

Open http://127.0.0.1:5173 in your browser.

Use this demo account:

Email: student@example.com  
Password: Study123!

## Redux concepts

Redux keeps the shared application state in one place.

0. **State:** The data the app currently holds, including the user, tasks, and selected filter.
1. **Store:** The central place where the Redux state is kept.
2. **Reducer:** Calculates the next state when an action happens.
3. **Action:** An object that describes an event, such as changing the task filter.
4. **Dispatch:** Sends an action to the store.
5. **Subscribe:** Adds a listener that runs after an action is dispatched.

For example, clicking the Active filter dispatches an action. The reducer updates the filter in the store, and React displays the active tasks.

The Redux inspector shows the recent actions and current state. Its Unsubscribe button pauses the inspector’s action log. The rest of the app continues working because React Redux has its own subscriptions.

## JWT authentication

JWT stands for JSON Web Token. In this app, the server creates a signed token after the user enters the correct login details.

The token has three parts:

- Header: contains the token type and signing algorithm.
- Payload: contains claims such as the user ID and expiry time.
- Signature: lets the server check whether the token has been changed.

The frontend sends the token with protected API requests. The server verifies it before allowing access to the tasks.

The payload is readable, so a signed JWT should not be treated as encrypted data.

## How to try the features

1. Sign in and add a task.
2. Complete the task and try the filters.
3. Check the Redux action log and current state.
4. Click Verify protected request to test the token.
5. Click Try a tampered token to see the server reject a modified signature.
6. To test expiry, sign in using the 30-second token option. Wait for it to expire, then verify it again.

## Limitations

This is a learning project with one demo account. Tasks are stored in server memory and reset when the server restarts.

The login token is stored in browser memory, so refreshing the page requires signing in again. Signing out clears the local session but does not revoke an already issued token.
