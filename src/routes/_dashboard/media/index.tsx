import { createFileRoute } from "@tanstack/react-router";
import { MediaGallery } from "@/components/custom/media-gallery";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
export const Route = createFileRoute("/_dashboard/media/")({
  component: () => (
    <main className="p-4">
      <Card>
        <CardHeader>
          <CardTitle>Media</CardTitle>
          <CardDescription>
            Koleksi gambar tenant untuk logo, produk dan panduan.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <MediaGallery />
        </CardContent>
      </Card>
    </main>
  ),
});
