import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

/** Temporary safe destination until the real dashboard UI is built. */
export function DashboardPlaceholder({
  label,
  title,
  description,
}: {
  label: string;
  title: string;
  description: string;
}) {
  return (
    <section className="flex flex-1 items-center justify-center px-5 py-10 sm:px-8">
      <Card className="w-full max-w-3xl gap-0">
        <CardHeader className="gap-3 pb-6">
          <Badge
            variant="secondary"
            className="w-fit bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300"
          >
            {label}
          </Badge>
          <CardTitle className="text-2xl">{title}</CardTitle>
          <CardDescription>{description}</CardDescription>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">
            Your access has been verified. Dashboard features will appear here
            in a later phase.
          </p>
        </CardContent>
      </Card>
    </section>
  );
}
