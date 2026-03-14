# SFTP Web Client

A production-oriented Next.js application that exposes a secure web interface for an SFTP server. The browser never talks to SFTP directly. Every file operation goes through server-side route handlers that validate paths, map errors safely, and stream uploads/downloads without buffering entire files into memory.

## Project Overview

- Frontend: Next.js App Router, React, TypeScript, Tailwind CSS, Suspense, XMLHttpRequest upload progress
- Backend: Next.js route handlers, Node.js streams, `ssh2-sftp-client`, `busboy`
- Infrastructure: Docker, Docker Compose, `atmoz/sftp`
- Security: path traversal protection, `/upload` sandboxing, server-side-only SFTP credentials

## Architecture Diagram

```text
+---------------------------+        HTTPS         +------------------------------+
| Browser / React UI        | -------------------> | Next.js App Router           |
|                           |                      |                              |
| - Directory tree          | <------------------- | - Server components          |
| - File list               |   JSON / streams     | - Route handlers             |
| - Preview panel           |                      | - XHR upload progress        |
+---------------------------+                      +---------------+--------------+
                                                                   |
                                                                   | SFTP over SSH
                                                                   v
                                                    +------------------------------+
                                                    | atmoz/sftp container         |
                                                    | chrooted user root           |
                                                    | /upload is the allowed base  |
                                                    +------------------------------+
```

## Key Design Decisions

- The UI calls only `/api/sftp/*`.
- The SFTP client is managed through a shared singleton connection pool wrapper to avoid reconnecting on every request.
- Downloads stream `SFTP read stream -> Node Response` directly.
- Uploads stream `multipart body -> Busboy -> SFTP write stream` directly.
- All remote paths are normalized and restricted to `/upload`.

## Project Structure

```text
sftp-web-client/
├── app/
├── components/
├── hooks/
├── lib/
├── tests/
├── docker-compose.yml
├── Dockerfile
├── submission.json
└── README.md
```

## Setup Instructions

### 1. Environment

Copy `.env.example` to `.env` if you want to run the app outside Docker with custom values.

```bash
cp .env.example .env
```

Default values:

```env
SFTP_HOST=sftp
SFTP_PORT=22
SFTP_USER=testuser
SFTP_PASSWORD=testpass
NEXT_PUBLIC_API_BASE_URL=http://localhost:3000
```

### 2. Local Development

```bash
npm install
npm run dev
```

The app will be available at `http://localhost:3000`.

### 3. Docker Run Instructions

Build and start both services:

```bash
docker compose up --build
```

Open `http://localhost:3000`.

Stop the stack:

```bash
docker compose down
```

## Docker Services

### `app`

- Builds the Next.js production image from `Dockerfile`
- Exposes port `3000`
- Depends on the `sftp` service
- Includes a healthcheck that validates the API can list `/upload`

### `sftp`

- Uses `atmoz/sftp`
- Creates a `testuser` account with password `testpass`
- Provides the `/upload` directory inside the user chroot

## API Documentation

### `GET /api/sftp/list?path=/upload`

Lists files and directories inside a remote path.

Response:

```json
[
  {
    "name": "file.txt",
    "type": "-",
    "size": 128,
    "modifyTime": 1710000000000,
    "rights": {
      "user": "rw",
      "group": "r",
      "other": "r"
    }
  }
]
```

### `GET /api/sftp/download?path=/upload/file.txt`

Streams a file download.

Headers:

- `Content-Type: application/octet-stream`
- `Content-Disposition: attachment`
- `Content-Length`

### `POST /api/sftp/upload`

`multipart/form-data`

Fields:

- `path`: destination directory under `/upload`
- `file`: uploaded file stream

Response:

```json
{
  "message": "File uploaded successfully",
  "filePath": "/upload/newfile.txt"
}
```

### `DELETE /api/sftp/delete?path=/upload/file.txt`

Deletes a file or directory recursively.

### `PATCH /api/sftp/rename`

Body:

```json
{
  "fromPath": "/upload/old-name.txt",
  "toPath": "/upload/new-name.txt"
}
```

## Streaming Explanation

### Downloads

- The route validates the requested path.
- It opens an SFTP read stream.
- The Node stream is converted to a web `ReadableStream` and returned directly.
- If the browser aborts the request, the SFTP stream is destroyed immediately.

### Uploads

- The route uses `busboy` to parse `multipart/form-data`.
- File bytes are piped directly into an SFTP write stream.
- No route handler buffers the whole file in memory.
- Upload size is capped at `100 MB`.
- Partial remote files are deleted if the upload fails or exceeds the limit.

## Security Considerations

- Only `/upload` and its children are allowed.
- Inputs containing `..`, backslash traversal attempts, or control characters are rejected.
- Credentials stay on the server and are never exposed to the browser.
- SFTP errors are mapped to safe HTTP responses like `404` and `403`.
- Internal error details are not leaked to the frontend.

## Testing

### Unit tests

```bash
npm test
```

### Playwright smoke test

Run the app first, then:

```bash
npm run test:e2e
```

## Submission Metadata

`submission.json` contains:

- SFTP credentials for the compose network
- the base directory `/upload`
- a sample download path `/upload/test-download.txt`
