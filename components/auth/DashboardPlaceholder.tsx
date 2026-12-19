import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { AuthShell } from "@/components/auth/AuthShell";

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
    <AuthShell>
      <Card className="gap-0">
        <CardHeader className="gap-3 pb-6">
          <Badge variant="secondary" className="w-fit">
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
    </AuthShell>
  );
}
