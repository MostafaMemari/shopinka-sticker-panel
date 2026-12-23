import { S3Client } from "@aws-sdk/client-s3";
export const BUCKET = process.env.ARVAN_BUCKET || "shopinka";
export function s3() {
  return new S3Client({
    region: "ir-central1",
    endpoint: "https://s3.ir-central1.arvanstorage.ir",
    credentials: { accessKeyId: (process.env.ARVAN_ACCESS_KEY || "").trim(), secretAccessKey: (process.env.ARVAN_SECRET_KEY || "").trim() },
  });
}
export const publicUrl = (key: string) => `https://${BUCKET}.s3.ir-central1.arvanstorage.ir/${encodeURIComponent(key)}`;
