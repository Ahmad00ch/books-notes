# Books Notes

Books Notes is a server-rendered web app for saving books, ratings, reading dates, cover images, and personal notes.

## Overview

This project uses Express, EJS, PostgreSQL, and Multer to provide a simple library-style interface for managing books from the browser.

## Features

- Add new books with a cover image
- Edit existing book entries
- Delete books from the library
- View detailed notes for each book
- Sort the library by rating, title, or recency

## Tech Stack

- Node.js
- Express
- EJS
- PostgreSQL
- Multer

## Getting Started

### 1. Set up environment variables

Copy [.env.example](.env.example) to `.env` and update the database values for your local machine.

### 2. Install dependencies

```bash
npm install
```

### 3. Start the app

```bash
npm start
```

### 4. Open the app

```text
http://localhost:3000
```

## Environment Variables

The app reads the following values from `.env`:

- `PORT`
- `DB_USER`
- `DB_HOST`
- `DB_NAME`
- `DB_PASSWORD`
- `DB_PORT`

## Project Structure

- `index.js` - Express server and routes
- `views/` - EJS templates
- `public/` - static CSS and frontend assets
- `uploads/` - uploaded cover images
