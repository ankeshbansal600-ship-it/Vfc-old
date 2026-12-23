import { AdminDashboardClient } from "@/components/admin/AdminDashboardClient";
import { CustomerStorefront } from "@/components/customer/CustomerStorefront";

interface HomePageProps {
  searchParams?: Promise<{ admin?: string | string[] }>;
}

export default async function HomePage({ searchParams }: HomePageProps) {
  const params = searchParams ? await searchParams : {};
  const adminFlag = Array.isArray(params.admin) ? params.admin[0] : params.admin;

  // The dedicated /admin route remains available. This same-origin entry point
  // also works in embedded/mobile preview containers that only allow the root
  // document to be opened directly.
  if (adminFlag === "1" || adminFlag === "true") {
    return <AdminDashboardClient />;
  }

  return <CustomerStorefront />;
}
