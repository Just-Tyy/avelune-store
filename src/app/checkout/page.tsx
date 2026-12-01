
import { Suspense } from "react";
import { redirect } from "next/navigation";

type CheckoutPageProps = {
  searchParams: Promise<{
    payment?: string;
    order?: string;
  }>;
};

function CheckoutRedirect({
  searchParams,
}: CheckoutPageProps) {
  return (
    <Suspense fallback={null}>
      <CheckoutRedirectContent searchParams={searchParams} />
    </Suspense>
  );
}

async function CheckoutRedirectContent({
  searchParams,
}: CheckoutPageProps) {
  const params = await searchParams;
  const query = new URLSearchParams();

  if (params.payment) {
    query.set("payment", params.payment);
  }

  if (params.order) {
    query.set("order", params.order);
  }

  const queryString = query.toString();

  return redirect(
    queryString ? `/cart?${queryString}` : "/cart"
  );
}

export default CheckoutRedirect;
