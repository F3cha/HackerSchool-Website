// Load test: many people browsing the site at once (k6, https://grafana.com/docs/k6/).
// Each virtual user acts like a visitor: opens a page, waits a few seconds, opens another.
// It only reads (GET), so it's safe to run against a database with real content.
// How to run it: see README.md in this folder.

import http from "k6/http";
import { check, group, sleep } from "k6";

const BASE_URL = (__ENV.BASE_URL || "http://localhost:8080").replace(/\/$/, "");
const USERS = Number(__ENV.USERS || 100);
const HOLD = __ENV.HOLD || "1m";

export const options = {
  scenarios: {
    visitors: {
      executor: "ramping-vus",
      startVUs: 0,
      stages: [
        { duration: "30s", target: USERS }, // people arrive
        { duration: HOLD, target: USERS }, // all of them browsing together
        { duration: "15s", target: 0 }, // they leave
      ],
      gracefulRampDown: "10s",
    },
  },
  // The run fails (exit code 99) if the site gets slow or starts erroring
  thresholds: {
    http_req_failed: ["rate<0.01"], // under 1% of requests fail
    "http_req_duration{kind:api}": ["p(95)<500", "p(99)<1500"], // API answers
    "http_req_duration{kind:image}": ["p(95)<1000"], // uploaded pictures
    checks: ["rate>0.99"],
  },
};

const api = (path, name) => http.get(`${BASE_URL}${path}`, { tags: { kind: "api", name: name || path } });
const image = (url) => url && http.get(`${BASE_URL}${url}`, { tags: { kind: "image", name: "/files/*" } });
const ok = (res, what) => check(res, { [`${what}: status 200`]: (r) => r.status === 200 });
const pick = (list) => list[Math.floor(Math.random() * list.length)];
// A person reads for a while before clicking again
const think = () => sleep(1 + Math.random() * 3);

// Runs once before the test: finds real ids and pictures, so the test needs no setup data
export function setup() {
  const posts = http.get(`${BASE_URL}/api/blogposts?size=50`);
  const projects = http.get(`${BASE_URL}/api/projects?size=50`);
  const activities = http.get(`${BASE_URL}/api/activities`);
  if (posts.status !== 200 || projects.status !== 200 || activities.status !== 200) {
    throw new Error(`The backend at ${BASE_URL} isn't answering. Is it running? Set BASE_URL to point at it.`);
  }
  return {
    postIds: posts.json("content").map((p) => p.id),
    projectIds: projects.json("content").map((p) => p.id),
    activityIds: activities.json().map((a) => a.id),
  };
}

export default function (data) {
  // The pages people visit, roughly how often (out of 100)
  const r = Math.random() * 100;
  if (r < 20) workshops(data);
  else if (r < 45) blog(data);
  else if (r < 70) projects(data);
  else if (r < 85) members();
  else home();
}

function home() {
  group("home", () => {
    ok(api("/api/activities"), "workshops");
    ok(api("/api/blogposts?page=0&size=3", "/api/blogposts?size=3"), "latest posts");
  });
  think();
}

function workshops({ activityIds }) {
  group("workshops", () => {
    const list = api("/api/activities");
    ok(list, "workshop list");
    think();
    if (activityIds.length) {
      const res = api(`/api/activities/${pick(activityIds)}`, "/api/activities/{id}");
      ok(res, "workshop");
      if (res.status === 200) image(res.json("photoUrl"));
    }
  });
  think();
}

function blog({ postIds }) {
  group("blog", () => {
    const list = api("/api/blogposts?page=0&size=9", "/api/blogposts?size=9");
    ok(list, "blog list");
    if (list.status === 200) list.json("content").slice(0, 3).forEach((p) => image(p.imageUrl));
    think();
    if (postIds.length) {
      const res = api(`/api/blogposts/${pick(postIds)}`, "/api/blogposts/{id}");
      ok(res, "post");
      if (res.status === 200) image(res.json("imageUrl"));
      ok(api("/api/blogposts?size=4"), "more posts");
    }
  });
  think();
}

function projects({ projectIds }) {
  group("projects", () => {
    const list = api("/api/projects?page=0&size=9", "/api/projects?size=9");
    ok(list, "project list");
    if (list.status === 200) list.json("content").slice(0, 3).forEach((p) => image(p.photos[0]?.url));
    think();
    if (projectIds.length) {
      const id = pick(projectIds);
      const res = api(`/api/projects/${id}`, "/api/projects/{id}");
      ok(res, "project");
      if (res.status === 200) image(res.json("photos.0.url"));
      ok(api(`/api/blogposts?projectId=${id}&size=6`, "/api/blogposts?projectId"), "project posts");
    }
  });
  think();
}

function members() {
  group("members", () => {
    ok(api("/api/members"), "members");
  });
  think();
}
