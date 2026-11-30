

\# Chat Application with Input Guard



A full-stack AI chat application with an integrated prompt-injection detection system.



\## Technology Stack



\- Frontend: React

\- Backend: Node.js, Express

\- Database: MongoDB Atlas

\- AI: Ollama

\- Security service: Python, FastAPI



\## Main Features



\- User registration and authentication

\- AI conversations with message persistence

\- Prompt-injection detection through Input Guard

\- Allow, flag, and block decisions

\- Guard policies: off, monitor, enforce

\- Request ID tracing

\- Per-layer detection timings

\- Privacy-safe structured guard logs

\- Admin-only monitoring APIs



\## Admin Access



New users receive the `user` role by default.



Promote an existing account using:



```bash

node scripts/makeAdmin.js your-email@example.com

```



Admin routes require authentication and the `admin` role.



\## Admin API Endpoints



| Method | Endpoint | Purpose |

|---|---|---|

| GET | /admin/scans | List scans |

| GET | /admin/scans/:id | View scan details |

| GET | /admin/stats/summary | Overall statistics |

| GET | /admin/stats/timeseries | Daily scan trends |

| GET | /admin/stats/categories | Detection categories |



Scan responses exclude message text by default.



\## Privacy and Retention



\- Guard logs contain metadata, not message content or API keys.

\- Scan text is automatically cleared after 30 days.

\- Complete scan records are automatically deleted after 180 days.

\- External LLM providers may receive message content when the LLM Judge is enabled.



\## Running the Application



Start the Express backend:



```bash

npm start

```



Start the FastAPI Input Guard separately using its configured virtual environment and startup command.



Start the React frontend using its development command.



\## Environment Configuration



Configure the required database URI, JWT secret, guard settings, and API keys in local environment files.



Never commit `.env` files, passwords, cookies, or API keys.



