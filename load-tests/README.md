# Load tests

[k6](https://grafana.com/docs/k6/) scripts that check how the backend copes with many people at once.

## `browse.js`: 100 people browsing together

Each virtual user behaves like a visitor: it opens the workshops, the blog, a post, the projects, a project or the members
page (including their pictures), reads for 1 to 4 seconds, then moves on. Over about 2 minutes:

1. 30 s: users arrive, up to 100
2. 1 min: all 100 browse at the same time
3. 15 s: they leave

It only reads, so it's safe against a database with real content. Ids come from the backend at the start, so no test data
is needed beyond what's already there.

**Passes when** under 1% of requests fail, 95% of API answers take under 500 ms (99% under 1.5 s), and 95% of pictures
load in under 1 s. If any of those fail, k6 says which, and exits with code 99.

### Run it

The backend must be running. With Docker, nothing needs installing (Git Bash; drop `MSYS_NO_PATHCONV=1` elsewhere):

```sh
cd load-tests
MSYS_NO_PATHCONV=1 docker run --rm -i -v "$PWD:/scripts" -e BASE_URL=http://host.docker.internal:8080 grafana/k6 run /scripts/browse.js
```

Or with k6 installed (`winget install k6`, `brew install k6`):

```sh
k6 run load-tests/browse.js
```

Settings, as environment variables (`-e NAME=value` with Docker, `k6 run -e NAME=value` otherwise):

| Variable | Default | What |
|---|---|---|
| `BASE_URL` | `http://localhost:8080` | The backend to test |
| `USERS` | `100` | How many people at the same time |
| `HOLD` | `1m` | How long they all browse together |

To find the limit, raise `USERS` (200, 500…) until the thresholds fail.

### Reading the results

- `http_req_duration`: how long answers took (`p(95)` = 95% were faster than this). Broken down per page in the
  `{kind:api}` / `{kind:image}` lines.
- `http_req_failed`: share of requests that failed.
- `checks`: share of answers that were 200.
- `iterations`: page visits completed.

Test against a backend set up like production: a local run on a laptop shares the CPU with k6 itself, Docker and the
database, so it shows trends and bottlenecks rather than the real server's capacity. Don't point it at the live site
without telling whoever runs it.
