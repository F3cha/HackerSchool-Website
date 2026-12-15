import { lazy, Suspense, useEffect } from "react";
import { Route, Routes, useLocation } from "react-router";
import BinaryRain from "./components/BinaryRain";
import Footer from "./components/Footer";
import Navbar from "./components/Navbar";
import { useLanguage } from "./i18n/context";
import About from "./pages/About";
import AdminContent from "./pages/admin/AdminContent";
import AdminLayout from "./pages/admin/AdminLayout";
import AdminOverview from "./pages/admin/AdminOverview";
import AdminUsers from "./pages/admin/AdminUsers";
import AdminWorkshopDetail from "./pages/admin/AdminWorkshopDetail";
import AdminWorkshops from "./pages/admin/AdminWorkshops";
import Blog from "./pages/Blog";
import ForgotPassword from "./pages/auth/ForgotPassword";
import Login from "./pages/auth/Login";
import Register from "./pages/auth/Register";
import SetPassword from "./pages/auth/SetPassword";
import Home from "./pages/Home";
import Members from "./pages/Members";
import Privacy from "./pages/Privacy";
import Profile from "./pages/Profile";
import Projects from "./pages/Projects";
import WorkshopDetail from "./pages/WorkshopDetail";
import Workshops from "./pages/Workshops";

// Loaded when first opened: the Markdown and code highlighting they bring are only for reading a post or project
const AdminBlogPost = lazy(() => import("./pages/admin/AdminBlogPost"));
const BlogEditor = lazy(() => import("./pages/BlogEditor"));
const BlogPostDetail = lazy(() => import("./pages/BlogPostDetail"));
const ProjectDetail = lazy(() => import("./pages/ProjectDetail"));
const ProjectEditor = lazy(() => import("./pages/ProjectEditor"));

// Placeholder until each page is built
function Placeholder({ title }: { title: string }) {
  const { t } = useLanguage();
  return (
    <main className="mx-auto max-w-[1200px] px-5 py-20">
      <h1 className="text-4xl">{title}</h1>
      <p className="mt-4 max-w-prose text-fg-muted">{t.placeholder.soon}</p>
      <a href="#" className="btn mt-6">{t.placeholder.cta}</a>
    </main>
  );
}

export default function App() {
  const { t } = useLanguage();
  const { pathname } = useLocation();

  // A new page starts at the top, like a normal page load (back/forward included, which is good enough for now)
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  return (
    // Column layout so the footer sits at the bottom even on short pages
    <div className="flex min-h-svh flex-col">
      <BinaryRain />
      <Navbar />
      <div className="flex-1">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/workshops" element={<Workshops />} />
          <Route path="/workshops/:id" element={<WorkshopDetail />} />
          <Route path="/members" element={<Members />} />
          <Route path="/projects" element={<Projects />} />
          <Route path="/projects/new" element={<Suspense><ProjectEditor /></Suspense>} />
          <Route path="/projects/:id/edit" element={<Suspense><ProjectEditor /></Suspense>} />
          <Route path="/projects/:id" element={<Suspense><ProjectDetail /></Suspense>} />
          <Route path="/blog" element={<Blog />} />
          <Route path="/blog/new" element={<Suspense><BlogEditor /></Suspense>} />
          <Route path="/blog/:id/edit" element={<Suspense><BlogEditor /></Suspense>} />
          <Route path="/blog/:id" element={<Suspense><BlogPostDetail /></Suspense>} />
          <Route path="/about" element={<About />} />
          <Route path="/profile" element={<Profile />} />
          <Route path="/privacy" element={<Privacy />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route path="/set-password" element={<SetPassword />} />
          <Route path="/admin" element={<AdminLayout />}>
            <Route index element={<AdminOverview />} />
            <Route path="workshops" element={<AdminWorkshops />} />
            <Route path="workshops/:id" element={<AdminWorkshopDetail />} />
            <Route path="content" element={<AdminContent />} />
            <Route path="content/blogposts/:id" element={<Suspense><AdminBlogPost /></Suspense>} />
            <Route path="users" element={<AdminUsers />} />
          </Route>
          <Route path="*" element={<Placeholder title={t.placeholder.notFound} />} />
        </Routes>
      </div>
      <Footer />
    </div>
  );
}
