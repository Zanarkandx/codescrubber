import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { Shield, Key, Server, Network, Copy, Download, Trash2, Clipboard, CheckCircle } from "lucide-react";
import { sanitizeText, defaultSanitizeOptions } from "@/lib/sanitization";
import { SanitizeRequest, SanitizeResponse } from "@shared/schema";

export default function Home() {
  const [inputText, setInputText] = useState("");
  const [outputText, setOutputText] = useState("");
  const [options, setOptions] = useState(defaultSanitizeOptions);
  const [stats, setStats] = useState({ credentials: 0, servers: 0, ips: 0, totalReplacements: 0 });
  const [mappings, setMappings] = useState<SanitizeResponse['mappings']>([]);
  const [processingTime, setProcessingTime] = useState(0);
  const { toast } = useToast();

  const sanitizeMutation = useMutation({
    mutationFn: (request: SanitizeRequest) => sanitizeText(request),
    onSuccess: (response) => {
      setOutputText(response.sanitizedText);
      setStats(response.stats);
      setMappings(response.mappings);
      setProcessingTime(response.processingTimeMs);
      toast({
        title: "Processing Complete",
        description: `Found and sanitized ${response.stats.totalReplacements} sensitive items in ${response.processingTimeMs}ms`,
      });
    },
    onError: (error) => {
      toast({
        title: "Processing Failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const handleSanitize = () => {
    if (!inputText.trim()) {
      toast({
        title: "No input text",
        description: "Please enter some text to sanitize",
        variant: "destructive",
      });
      return;
    }

    sanitizeMutation.mutate({
      text: inputText,
      options,
    });
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(outputText);
      toast({
        title: "Copied to clipboard",
        description: "Sanitized text has been copied to your clipboard",
      });
    } catch (error) {
      toast({
        title: "Copy failed",
        description: "Failed to copy to clipboard",
        variant: "destructive",
      });
    }
  };

  const handleDownload = () => {
    const blob = new Blob([outputText], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "sanitized_text.txt";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handlePaste = async () => {
    try {
      const text = await navigator.clipboard.readText();
      setInputText(text);
      toast({
        title: "Pasted from clipboard",
        description: "Text has been pasted from your clipboard",
      });
    } catch (error) {
      toast({
        title: "Paste failed",
        description: "Failed to read from clipboard",
        variant: "destructive",
      });
    }
  };

  const handleClear = () => {
    setInputText("");
    setOutputText("");
    setStats({ credentials: 0, servers: 0, ips: 0, totalReplacements: 0 });
    setMappings([]);
    setProcessingTime(0);
  };

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Header */}
      <header className="bg-white border-b border-slate-200 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center space-x-3">
              <div className="flex items-center justify-center w-10 h-10 bg-primary rounded-lg">
                <Shield className="text-white text-lg" />
              </div>
              <div>
                <h1 className="text-xl font-semibold text-slate-900">SecureClean</h1>
                <p className="text-sm text-slate-600">Text Sanitization Tool</p>
              </div>
            </div>
            <div className="flex items-center space-x-4">
              <div className="hidden sm:flex items-center space-x-2 text-sm text-slate-600">
                <CheckCircle className="w-4 h-4 text-green-600" />
                <span>Zero Persistence</span>
              </div>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Stats Cards */}
        <div className="mb-8 grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-slate-600">Credentials Detected</p>
                  <p className="text-2xl font-semibold text-slate-900">{stats.credentials}</p>
                </div>
                <div className="w-10 h-10 bg-amber-100 rounded-lg flex items-center justify-center">
                  <Key className="text-amber-600" />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-slate-600">Servers Found</p>
                  <p className="text-2xl font-semibold text-slate-900">{stats.servers}</p>
                </div>
                <div className="w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center">
                  <Server className="text-blue-600" />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-slate-600">IP Addresses</p>
                  <p className="text-2xl font-semibold text-slate-900">{stats.ips}</p>
                </div>
                <div className="w-10 h-10 bg-green-100 rounded-lg flex items-center justify-center">
                  <Network className="text-green-600" />
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Main Processing Area */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Input Section */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-slate-900">Input Text</h2>
              <div className="flex items-center space-x-2">
                <Button variant="ghost" size="sm" onClick={handleClear}>
                  <Trash2 className="w-4 h-4 mr-1" />
                  Clear
                </Button>
                <Button variant="ghost" size="sm" onClick={handlePaste}>
                  <Clipboard className="w-4 h-4 mr-1" />
                  Paste
                </Button>
              </div>
            </div>

            <div className="relative">
              <Textarea
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                placeholder="Paste your text, code, configuration files, or any content that may contain sensitive information here..."
                className="min-h-96 font-mono text-sm resize-none"
              />
              <div className="absolute bottom-3 right-3 text-xs text-slate-500">
                {inputText.length} characters
              </div>
            </div>

            {/* Detection Options */}
            <Card>
              <CardContent className="p-4">
                <h3 className="text-sm font-medium text-slate-900 mb-3">Detection Settings</h3>
                <div className="space-y-2">
                  <div className="flex items-center space-x-2">
                    <Checkbox
                      id="detect-credentials"
                      checked={options.detectCredentials}
                      onCheckedChange={(checked) => 
                        setOptions({...options, detectCredentials: checked as boolean})
                      }
                    />
                    <Label htmlFor="detect-credentials" className="text-sm text-slate-700">
                      API Keys & Credentials
                    </Label>
                  </div>
                  <div className="flex items-center space-x-2">
                    <Checkbox
                      id="detect-servers"
                      checked={options.detectServers}
                      onCheckedChange={(checked) => 
                        setOptions({...options, detectServers: checked as boolean})
                      }
                    />
                    <Label htmlFor="detect-servers" className="text-sm text-slate-700">
                      Server Names & Hostnames
                    </Label>
                  </div>
                  <div className="flex items-center space-x-2">
                    <Checkbox
                      id="detect-ips"
                      checked={options.detectIPs}
                      onCheckedChange={(checked) => 
                        setOptions({...options, detectIPs: checked as boolean})
                      }
                    />
                    <Label htmlFor="detect-ips" className="text-sm text-slate-700">
                      IP Addresses
                    </Label>
                  </div>
                  <div className="flex items-center space-x-2">
                    <Checkbox
                      id="detect-entropy"
                      checked={options.detectHighEntropy}
                      onCheckedChange={(checked) => 
                        setOptions({...options, detectHighEntropy: checked as boolean})
                      }
                    />
                    <Label htmlFor="detect-entropy" className="text-sm text-slate-700">
                      High-Entropy Strings
                    </Label>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Button 
              onClick={handleSanitize} 
              disabled={sanitizeMutation.isPending}
              className="w-full"
            >
              <Shield className="w-4 h-4 mr-2" />
              {sanitizeMutation.isPending ? "Processing..." : "Sanitize Text"}
            </Button>
          </div>

          {/* Output Section */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-slate-900">Sanitized Output</h2>
              <div className="flex items-center space-x-2">
                <Button variant="ghost" size="sm" onClick={handleCopy} disabled={!outputText}>
                  <Copy className="w-4 h-4 mr-1" />
                  Copy
                </Button>
                <Button variant="ghost" size="sm" onClick={handleDownload} disabled={!outputText}>
                  <Download className="w-4 h-4 mr-1" />
                  Download
                </Button>
              </div>
            </div>

            <div className="relative">
              <Textarea
                value={outputText}
                readOnly
                className="min-h-96 font-mono text-sm bg-slate-50 resize-none"
              />
            </div>

            {/* Replacement Mappings */}
            {mappings.length > 0 && (
              <Card>
                <CardContent className="p-4">
                  <h3 className="text-sm font-medium text-slate-900 mb-3">Replacement Mappings</h3>
                  <div className="space-y-2 max-h-32 overflow-y-auto">
                    {mappings.map((mapping, index) => (
                      <div key={index} className="flex justify-between items-center text-xs">
                        <span className="font-mono text-red-600 bg-red-50 px-2 py-1 rounded truncate max-w-32">
                          {mapping.original}
                        </span>
                        <span className="text-slate-400">→</span>
                        <span className="font-mono text-green-600 bg-green-50 px-2 py-1 rounded">
                          {mapping.replacement}
                        </span>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Processing Status */}
            {outputText && (
              <Card className="border-green-200 bg-green-50">
                <CardContent className="p-4">
                  <div className="flex items-center space-x-2">
                    <CheckCircle className="w-5 h-5 text-green-600" />
                    <span className="text-sm font-medium text-green-800">Processing Complete</span>
                  </div>
                  <p className="text-sm text-green-700 mt-1">
                    Found and sanitized {stats.totalReplacements} sensitive items in {processingTime}ms
                  </p>
                </CardContent>
              </Card>
            )}
          </div>
        </div>

        {/* Advanced Options */}
        <Card className="mt-8">
          <CardContent className="p-6">
            <h3 className="text-lg font-semibold text-slate-900 mb-4">Advanced Options</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              <div>
                <Label className="text-sm font-medium text-slate-700 mb-2">Output Format</Label>
                <Select
                  value={options.outputFormat}
                  onValueChange={(value) => setOptions({...options, outputFormat: value as any})}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="plain">Plain Text</SelectItem>
                    <SelectItem value="json">JSON</SelectItem>
                    <SelectItem value="diff">Diff View</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label className="text-sm font-medium text-slate-700 mb-2">Replacement Style</Label>
                <Select
                  value={options.replacementStyle}
                  onValueChange={(value) => setOptions({...options, replacementStyle: value as any})}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="descriptive">Descriptive (server1, api_key_abc123)</SelectItem>
                    <SelectItem value="generic">Generic (placeholder1, placeholder2)</SelectItem>
                    <SelectItem value="redacted">Redacted ([REDACTED])</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label className="text-sm font-medium text-slate-700 mb-2">Sensitivity Level</Label>
                <Select
                  value={options.sensitivityLevel}
                  onValueChange={(value) => setOptions({...options, sensitivityLevel: value as any})}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="conservative">Conservative</SelectItem>
                    <SelectItem value="balanced">Balanced</SelectItem>
                    <SelectItem value="aggressive">Aggressive</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </CardContent>
        </Card>
      </main>

      {/* Footer */}
      <footer className="bg-white border-t border-slate-200 mt-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="flex flex-col md:flex-row justify-between items-center">
            <div className="mb-4 md:mb-0">
              <p className="text-sm text-slate-600">
                <Shield className="inline w-4 h-4 text-green-600 mr-1" />
                Secure processing with zero data persistence
              </p>
            </div>
            <div className="flex items-center space-x-6 text-sm text-slate-600">
              <a href="#" className="hover:text-slate-900 transition-colors">
                Documentation
              </a>
              <a href="#" className="hover:text-slate-900 transition-colors">
                GitHub
              </a>
              <a href="#" className="hover:text-slate-900 transition-colors">
                Report Issue
              </a>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
