import { useState } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { CodeBlock } from "./code-block";
import type { ApiEndpoint } from "@shared/schema";

const methodColors: Record<string, string> = {
  GET: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20",
  POST: "bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20",
  PUT: "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20",
  DELETE: "bg-red-500/10 text-red-600 dark:text-red-400 border-red-500/20",
};

interface ApiEndpointCardProps {
  endpoint: ApiEndpoint;
}

export function ApiEndpointCard({ endpoint }: ApiEndpointCardProps) {
  const [isExpanded, setIsExpanded] = useState(false);

  return (
    <Card className="hover-elevate" data-testid={`card-api-endpoint-${endpoint.path.replace(/\//g, "-")}`}>
      <Collapsible open={isExpanded} onOpenChange={setIsExpanded}>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between gap-4 flex-wrap">
            <div className="flex items-center gap-3">
              <Badge
                variant="outline"
                className={`font-mono font-medium ${methodColors[endpoint.method]}`}
              >
                {endpoint.method}
              </Badge>
              <code className="text-sm font-mono font-medium">{endpoint.path}</code>
            </div>
            <CollapsibleTrigger asChild>
              <Button variant="ghost" size="sm" data-testid="button-expand-endpoint">
                {isExpanded ? (
                  <ChevronUp className="h-4 w-4" />
                ) : (
                  <ChevronDown className="h-4 w-4" />
                )}
              </Button>
            </CollapsibleTrigger>
          </div>
          <p className="text-sm text-muted-foreground mt-2">{endpoint.description}</p>
        </CardHeader>
        <CollapsibleContent>
          <CardContent className="pt-0 pb-4">
            <div className="border-t pt-4 space-y-4">
              {endpoint.parameters && endpoint.parameters.length > 0 && (
                <div>
                  <h4 className="text-sm font-medium mb-2">Parameters</h4>
                  <div className="rounded-lg border overflow-hidden">
                    <table className="w-full text-sm">
                      <thead className="bg-muted/50">
                        <tr>
                          <th className="text-left px-3 py-2 font-medium">Name</th>
                          <th className="text-left px-3 py-2 font-medium">Type</th>
                          <th className="text-left px-3 py-2 font-medium">Required</th>
                          <th className="text-left px-3 py-2 font-medium">Description</th>
                        </tr>
                      </thead>
                      <tbody>
                        {endpoint.parameters.map((param, i) => (
                          <tr key={i} className="border-t">
                            <td className="px-3 py-2 font-mono text-xs">{param.name}</td>
                            <td className="px-3 py-2">
                              <Badge variant="secondary" className="font-mono text-xs">
                                {param.type}
                              </Badge>
                            </td>
                            <td className="px-3 py-2">
                              {param.required ? (
                                <Badge className="bg-red-500/10 text-red-600 dark:text-red-400 border-red-500/20 text-xs">
                                  Required
                                </Badge>
                              ) : (
                                <span className="text-muted-foreground text-xs">Optional</span>
                              )}
                            </td>
                            <td className="px-3 py-2 text-muted-foreground">{param.description}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
              {endpoint.response && (
                <div>
                  <h4 className="text-sm font-medium mb-2">Response</h4>
                  <CodeBlock code={endpoint.response} language="json" />
                </div>
              )}
            </div>
          </CardContent>
        </CollapsibleContent>
      </Collapsible>
    </Card>
  );
}
