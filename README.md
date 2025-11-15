# Collaborative Drawing Platform

## Features

- **Real-Time Collaboration:** Multiple users can draw on the same canvas in real-time.
- **User Authentication:** Secure user authentication using JWT (JSON Web Tokens).
- **Persistent Storage:** Drawings are saved in MongoDB, allowing users to retrieve and continue their work later.
- **Undo/Redo Functionality:** Users can undo and redo their actions.
- **Different Tools and Colors:** Choose from various drawing tools and colors.
- **Responsive Design:** Works seamlessly on desktops, tablets, and mobile devices.
- **Room Creation:** Users can create and join specific rooms for focused collaboration.

## Getting Started


### Installation


1. **Install server dependencies:**

   ```bash
        cd server
        npm install
   ```
2. **Install client dependencies:**

   ```bash
        cd ../client
        npm install
   ```
3. **Set up environment variables:**

   Create a .env file in the server directory with the following content:
    ```
        MONGO_URI=your-mongodb-uri
        JWT_SECRET=your-secret-key
    ```

4. **Run the application:**

    Open two terminal windows and run the following commands in each:

    ***Server:***
   ```bash
        cd server
        npm start
   ```
    ***Client:***
   ```bash
        cd client
        npm start
   ```

## Usage

- **Create/Join Room:** Users can create a new room or join an existing room to collaborate with specific groups.
- **Drawing Tools:** Use the toolbar to select different drawing tools and colors.
- **Real-Time Collaboration:** Invite others to join your session and draw together.
- **Save/Load Drawings:** Save your drawings to the database and load them later to continue working.
- **Undo/Redo:** Use the undo/redo buttons to revert or reapply your actions.

## Technologies Used

- **Frontend:**
  - CSS 
  - HTML
  - JavaScript
  - Socket.io-client

- **Backend:**
  - Node.js
  - Express
  - Socket.io

  -**Known Limitations:**
  - can't able to make it responsive for all devices because of our college practicals and time limitation of 5 days
  - took almost 5 days to complete it 

