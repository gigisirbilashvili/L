CREATE TABLE "Order" (
    "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    "checkoutKey" UUID NOT NULL UNIQUE,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "currency" TEXT NOT NULL DEFAULT 'USD',
    "subtotalCents" INTEGER NOT NULL CHECK ("subtotalCents" >= 0),
    "totalCents" INTEGER NOT NULL CHECK ("totalCents" >= 0)
);

CREATE TABLE "OrderItem" (
    "orderId" UUID NOT NULL REFERENCES "Order"("id") ON UPDATE CASCADE,
    "productId" UUID NOT NULL REFERENCES "Product"("id") ON UPDATE CASCADE,
    "productName" TEXT NOT NULL,
    "unitPriceCents" INTEGER NOT NULL CHECK ("unitPriceCents" >= 0),
    "quantity" INTEGER NOT NULL CHECK ("quantity" > 0),
    PRIMARY KEY ("orderId", "productId")
);
