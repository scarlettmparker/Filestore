import { RouteObject, useRoutes, Navigate } from "react-router-dom";
import { Suspense } from "react";
import { preloadableLazy as lazy } from "@sun/ssr";
import BucketSkeleton from "~/components/bucket-skeleton";
import HomeSkeleton from "~/components/home-skeleton";
import { AdminPageSkeleton, IpDetailSkeleton } from "~/components/admin/skeletons";
import TailscalePageSkeleton from "~/components/admin/tailscale-page-skeleton";

const Index = lazy(() => import("~/routes/index"));
const ViewerRoute = lazy(() => import("~/routes/viewer/viewer"));
const NotFound = lazy(() => import("~/routes/not-found"));
const Status = lazy(() => import("~/routes/status"));
const BucketLayout = lazy(() => import("~/routes/bucket/bucket-layout"));
const Login = lazy(() => import("~/routes/login"));
const AdminLayout = lazy(() => import("~/routes/admin/admin-layout"));
const Admin = lazy(() => import("~/routes/admin"));
const AccountDetailPage = lazy(() => import("~/routes/admin/account-detail-page"));
const IpConfig = lazy(() => import("~/routes/admin/ip-config"));
const IpDetailPage = lazy(() => import("~/routes/admin/ip-config/ip-detail-page"));
const TailscalePage = lazy(() => import("~/routes/admin/access/tailscale/tailscale-page"));
const TailscaleNodeDetail = lazy(
  () => import("~/routes/admin/access/tailscale/tailscale-node-detail"),
);

/**
 * List of routes.
 */
export const routes: RouteObject[] = [
  {
    path: "/",
    element: (
      <Suspense fallback={<HomeSkeleton />}>
        <Index />
      </Suspense>
    ),
  },
  {
    path: "status",
    element: <Status />,
  },
  {
    path: "viewer",
    element: (
      <Suspense fallback={<HomeSkeleton />}>
        <ViewerRoute />
      </Suspense>
    ),
  },
  {
    path: "bucket/:alias/*",
    element: (
      <Suspense fallback={<BucketSkeleton />}>
        <BucketLayout />
      </Suspense>
    ),
  },
  {
    path: "bucket/:alias",
    element: (
      <Suspense fallback={<BucketSkeleton />}>
        <BucketLayout />
      </Suspense>
    ),
  },
  {
    path: "/login",
    element: (
      <Suspense fallback={<HomeSkeleton />}>
        <Login />
      </Suspense>
    ),
  },
  {
    path: "admin",
    element: (
      <Suspense fallback={<AdminPageSkeleton />}>
        <AdminLayout />
      </Suspense>
    ),
    children: [
      {
        path: "access",
        element: <Navigate to="/admin/access/ip" replace />,
      },
      {
        path: "",
        element: (
          <Suspense fallback={<AdminPageSkeleton />}>
            <Admin />
          </Suspense>
        ),
        children: [
          {
            path: ":id",
            element: <AccountDetailPage />,
          },
        ],
      },
      {
        path: "access/ip",
        element: (
          <Suspense fallback={<AdminPageSkeleton />}>
            <IpConfig />
          </Suspense>
        ),
        children: [
          {
            path: ":id",
            element: <IpDetailPage />,
          },
        ],
      },
      {
        path: "access/tailscale",
        element: (
          <Suspense fallback={<TailscalePageSkeleton />}>
            <TailscalePage />
          </Suspense>
        ),
        children: [
          {
            path: ":id",
            element: (
              <Suspense fallback={<IpDetailSkeleton />}>
                <TailscaleNodeDetail />
              </Suspense>
            ),
          },
        ],
      },
    ],
  },
  {
    path: "*",
    element: <NotFound />,
  },
];

export const Router = () => {
  return useRoutes(routes);
};
