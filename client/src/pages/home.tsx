import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { Sparkles, Key, Server, Network, Copy, Download, Trash2, Clipboard, CheckCircle, User, Eye, EyeOff } from "lucide-react";
import { ThemeToggle } from "@/components/theme-toggle";
import { sanitizeText, defaultSanitizeOptions } from "@/lib/sanitization";
import { SanitizeRequest, SanitizeResponse } from "@shared/schema";
import { SyntaxHighlighter } from "@/components/syntax-highlighter";

export default function Home() {
  const [inputText, setInputText] = useState("");
  const [outputText, setOutputText] = useState("");
  const [options, setOptions] = useState(defaultSanitizeOptions);
  const [stats, setStats] = useState({ credentials: 0, servers: 0, ips: 0, names: 0, totalReplacements: 0 });
  const [mappings, setMappings] = useState<SanitizeResponse['mappings']>([]);
  const [processingTime, setProcessingTime] = useState(0);
  const [showInputPreview, setShowInputPreview] = useState(false);
  const [showOutputPreview, setShowOutputPreview] = useState(true);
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
    setStats({ credentials: 0, servers: 0, ips: 0, names: 0, totalReplacements: 0 });
    setMappings([]);
    setProcessingTime(0);
  };

  const handleInPlaceScrub = async () => {
    if (!inputText.trim()) {
      toast({
        title: "No text to scrub",
        description: "Please enter some text first",
        variant: "destructive",
      });
      return;
    }

    try {
      const startTime = Date.now();
      const result = await sanitizeText({ text: inputText, options });
      const endTime = Date.now();

      // Replace the input text with sanitized output
      setInputText(result.sanitizedText);
      setOutputText(result.sanitizedText);
      setStats(result.stats);
      setMappings(result.mappings);
      setProcessingTime(endTime - startTime);

      toast({
        title: "Text scrubbed in place",
        description: `Sanitized ${result.stats.totalReplacements} items`,
      });
    } catch (error) {
      toast({
        title: "Scrubbing failed",
        description: "Failed to sanitize text",
        variant: "destructive",
      });
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50/30 to-indigo-50/20 dark:from-slate-900 dark:via-slate-800/30 dark:to-slate-900/20">
      {/* Background Pattern */}
      <div className="absolute inset-0 opacity-30 dark:opacity-20">
        <div className="absolute inset-0 bg-gradient-to-r from-blue-100/20 to-indigo-100/20 dark:from-blue-900/10 dark:to-indigo-900/10"></div>
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_1px_1px,rgba(255,255,255,0.8)_1px,transparent_0)] dark:bg-[radial-gradient(circle_at_1px_1px,rgba(255,255,255,0.1)_1px,transparent_0)] bg-[length:20px_20px]"></div>
      </div>
      
      {/* Header */}
      <header className="relative bg-white/80 dark:bg-slate-900/80 backdrop-blur-sm border-b border-slate-200/50 dark:border-slate-700/50 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center space-x-3">
              <div className="flex items-center justify-center w-10 h-10 bg-gradient-to-br from-blue-600 to-indigo-600 rounded-lg shadow-lg">
                <Sparkles className="text-white text-lg" />
              </div>
              <div>
                <h1 className="text-xl font-semibold text-slate-900 dark:text-slate-100">CodeScrubber</h1>
                <p className="text-sm text-slate-600 dark:text-slate-400">Text Sanitization Tool</p>
              </div>
            </div>
            <div className="flex items-center space-x-4">
              <div className="hidden sm:flex items-center space-x-2 text-sm text-slate-600 dark:text-slate-400">
                <CheckCircle className="w-4 h-4 text-green-600 dark:text-green-400" />
                <span>Zero Persistence</span>
              </div>
              <ThemeToggle />
            </div>
          </div>
        </div>
      </header>

      <main className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Stats Cards */}
        <div className="mb-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Card className="bg-white/60 dark:bg-slate-800/60 backdrop-blur-sm border-slate-200/50 dark:border-slate-700/50 shadow-lg hover:shadow-xl transition-all duration-200">
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-slate-600 dark:text-slate-400">Credentials Detected</p>
                  <p className="text-2xl font-semibold text-slate-900 dark:text-slate-100">{stats.credentials}</p>
                </div>
                <div className="w-10 h-10 bg-gradient-to-br from-amber-400 to-orange-500 rounded-lg flex items-center justify-center shadow-md">
                  <Key className="text-white w-5 h-5" />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-white/60 dark:bg-slate-800/60 backdrop-blur-sm border-slate-200/50 dark:border-slate-700/50 shadow-lg hover:shadow-xl transition-all duration-200">
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-slate-600 dark:text-slate-400">Servers Found</p>
                  <p className="text-2xl font-semibold text-slate-900 dark:text-slate-100">{stats.servers}</p>
                </div>
                <div className="w-10 h-10 bg-gradient-to-br from-blue-500 to-cyan-500 rounded-lg flex items-center justify-center shadow-md">
                  <Server className="text-white w-5 h-5" />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-white/60 dark:bg-slate-800/60 backdrop-blur-sm border-slate-200/50 dark:border-slate-700/50 shadow-lg hover:shadow-xl transition-all duration-200">
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-slate-600 dark:text-slate-400">IP Addresses</p>
                  <p className="text-2xl font-semibold text-slate-900 dark:text-slate-100">{stats.ips}</p>
                </div>
                <div className="w-10 h-10 bg-gradient-to-br from-green-500 to-emerald-500 rounded-lg flex items-center justify-center shadow-md">
                  <Network className="text-white w-5 h-5" />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-white/60 dark:bg-slate-800/60 backdrop-blur-sm border-slate-200/50 dark:border-slate-700/50 shadow-lg hover:shadow-xl transition-all duration-200">
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-slate-600 dark:text-slate-400">Names Found</p>
                  <p className="text-2xl font-semibold text-slate-900 dark:text-slate-100">{stats.names}</p>
                </div>
                <div className="w-10 h-10 bg-gradient-to-br from-purple-500 to-pink-500 rounded-lg flex items-center justify-center shadow-md">
                  <User className="text-white w-5 h-5" />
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
              <div className="flex items-center space-x-3">
                <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">Input Text</h2>
                {inputText && showInputPreview && (
                  <span className="text-xs bg-blue-100 dark:bg-blue-900 text-blue-700 dark:text-blue-300 px-2 py-1 rounded-full">
                    Syntax Highlighted
                  </span>
                )}
              </div>
              <div className="flex items-center space-x-2">
                <Button variant="ghost" size="sm" onClick={handleClear}>
                  <Trash2 className="w-4 h-4 mr-1" />
                  Clear
                </Button>
                <Button variant="ghost" size="sm" onClick={handlePaste}>
                  <Clipboard className="w-4 h-4 mr-1" />
                  Paste
                </Button>
                <Button 
                  variant="ghost" 
                  size="sm" 
                  onClick={handleInPlaceScrub}
                  disabled={!inputText.trim()}
                  className="text-blue-600 hover:text-blue-700 hover:bg-blue-50 dark:text-blue-400 dark:hover:text-blue-300 dark:hover:bg-blue-900/20"
                >
                  <Sparkles className="w-4 h-4 mr-1" />
                  Scrub
                </Button>
              </div>
            </div>

            <div className="relative">
              {!showInputPreview ? (
                <Textarea
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  placeholder="Paste your text, code, configuration files, or any content that may contain sensitive information here..."
                  className="h-96 max-h-96 font-mono text-sm resize-none overflow-y-auto"
                />
              ) : (
                <div className="h-96 max-h-96 border border-slate-200 dark:border-slate-700 rounded-md p-3 bg-white dark:bg-slate-900 overflow-y-auto">
                  <SyntaxHighlighter 
                    text={inputText || "No input text to display"} 
                    type="input"
                    className="text-slate-600 dark:text-slate-400"
                  />
                </div>
              )}
              <div className="absolute bottom-3 right-3 flex items-center space-x-2">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setShowInputPreview(!showInputPreview)}
                  className="text-xs bg-white/80 dark:bg-slate-800/80 hover:bg-white/90 dark:hover:bg-slate-700/90"
                >
                  {showInputPreview ? <EyeOff className="w-3 h-3 mr-1" /> : <Eye className="w-3 h-3 mr-1" />}
                  {showInputPreview ? "Edit" : "Preview"}
                </Button>
                <span className="text-xs text-slate-500 dark:text-slate-400 bg-white/80 dark:bg-slate-800/80 px-2 py-1 rounded">
                  {inputText.length} characters
                </span>
              </div>
            </div>

            {/* Detection Options */}
            <Card className="bg-white/60 dark:bg-slate-800/60 backdrop-blur-sm border-slate-200/50 dark:border-slate-700/50 shadow-lg">
              <CardContent className="p-4">
                <h3 className="text-sm font-medium text-slate-900 dark:text-slate-100 mb-3">Detection Settings</h3>
                <div className="space-y-2">
                  <div className="flex items-center space-x-2">
                    <Checkbox
                      id="detect-credentials"
                      checked={options.detectCredentials}
                      onCheckedChange={(checked) => 
                        setOptions({...options, detectCredentials: checked as boolean})
                      }
                    />
                    <Label htmlFor="detect-credentials" className="text-sm text-slate-700 dark:text-slate-300">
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
                    <Label htmlFor="detect-servers" className="text-sm text-slate-700 dark:text-slate-300">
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
                    <Label htmlFor="detect-ips" className="text-sm text-slate-700 dark:text-slate-300">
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
                    <Label htmlFor="detect-entropy" className="text-sm text-slate-700 dark:text-slate-300">
                      High-Entropy Strings
                    </Label>
                  </div>
                  <div className="flex items-center space-x-2">
                    <Checkbox
                      id="detect-names"
                      checked={options.detectNames}
                      onCheckedChange={(checked) => 
                        setOptions({...options, detectNames: checked as boolean})
                      }
                    />
                    <Label htmlFor="detect-names" className="text-sm text-slate-700 dark:text-slate-300">
                      Names & Usernames
                    </Label>
                  </div>
                  {options.detectNames && (
                    <div className="ml-6 flex items-center space-x-2">
                      <Checkbox
                        id="advanced-names"
                        checked={options.enableAdvancedNameDetection}
                        onCheckedChange={(checked) => 
                          setOptions({...options, enableAdvancedNameDetection: checked as boolean})
                        }
                      />
                      <Label htmlFor="advanced-names" className="text-sm text-slate-600 dark:text-slate-400">
                        Advanced NLP Detection (Future Release)
                      </Label>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>

            <Button 
              onClick={handleSanitize} 
              disabled={sanitizeMutation.isPending}
              className="w-full bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 shadow-lg"
            >
              <Sparkles className="w-4 h-4 mr-2" />
              {sanitizeMutation.isPending ? "Processing..." : "Scrub Text"}
            </Button>
          </div>

          {/* Output Section */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-3">
                <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">Sanitized Output</h2>
                {outputText && showOutputPreview && (
                  <span className="text-xs bg-green-100 dark:bg-green-900 text-green-700 dark:text-green-300 px-2 py-1 rounded-full">
                    Syntax Highlighted
                  </span>
                )}
              </div>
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
              {!showOutputPreview ? (
                <Textarea
                  value={outputText}
                  readOnly
                  className="h-96 max-h-96 font-mono text-sm bg-slate-50 dark:bg-slate-900 resize-none overflow-y-auto"
                />
              ) : (
                <div className="h-96 max-h-96 border border-slate-200 dark:border-slate-700 rounded-md p-3 bg-slate-50 dark:bg-slate-900 overflow-y-auto">
                  <SyntaxHighlighter 
                    text={outputText || "No output generated yet. Click 'Scrub Text' to process your input."} 
                    type="output"
                    className="text-slate-700 dark:text-slate-300"
                  />
                </div>
              )}
              <div className="absolute bottom-3 right-3">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setShowOutputPreview(!showOutputPreview)}
                  className="text-xs text-slate-600 dark:text-slate-400 bg-white/80 dark:bg-slate-800/80 hover:bg-white/90 dark:hover:bg-slate-700/90"
                  disabled={!outputText}
                >
                  {showOutputPreview ? <EyeOff className="w-3 h-3 mr-1" /> : <Eye className="w-3 h-3 mr-1" />}
                  {showOutputPreview ? "Raw" : "Highlighted"}
                </Button>
              </div>
            </div>

            {/* Replacement Mappings */}
            {mappings.length > 0 && (
              <Card className="bg-white/60 dark:bg-slate-800/60 backdrop-blur-sm border-slate-200/50 dark:border-slate-700/50 shadow-lg">
                <CardContent className="p-4">
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="text-sm font-medium text-slate-900 dark:text-slate-100">Replacement Mappings</h3>
                    <Button 
                      variant="ghost" 
                      size="sm" 
                      onClick={() => {
                        const mappingText = mappings.map(m => `${m.original} → ${m.replacement}`).join('\n');
                        navigator.clipboard.writeText(mappingText);
                        toast({
                          title: "Mappings copied",
                          description: "Replacement mappings copied to clipboard"
                        });
                      }}
                    >
                      <Copy className="w-3 h-3 mr-1" />
                      Copy
                    </Button>
                  </div>
                  <div className="space-y-2 max-h-32 overflow-y-auto">
                    {mappings.map((mapping, index) => {
                      const getReplacementColor = (replacement: string, type: string) => {
                        if (replacement.includes('***REDACTED***')) {
                          return 'text-red-600 bg-red-100 dark:bg-red-900/30';
                        } else if (replacement.startsWith('user')) {
                          return 'text-blue-600 bg-blue-100 dark:bg-blue-900/30';
                        } else if (replacement.startsWith('server')) {
                          return 'text-orange-600 bg-orange-100 dark:bg-orange-900/30';
                        } else if (replacement.startsWith('ip_')) {
                          return 'text-purple-600 bg-purple-100 dark:bg-purple-900/30';
                        }
                        return 'text-green-600 bg-green-100 dark:bg-green-900/30';
                      };

                      return (
                        <div key={index} className="flex justify-between items-center text-xs">
                          <span className="font-mono text-slate-600 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 px-2 py-1 rounded truncate max-w-32">
                            {mapping.original}
                          </span>
                          <span className="text-slate-400 dark:text-slate-500 mx-2">→</span>
                          <span className={`font-mono px-2 py-1 rounded font-medium ${getReplacementColor(mapping.replacement, mapping.type)}`}>
                            {mapping.replacement}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Processing Status */}
            {outputText && (
              <Card className="border-green-200 dark:border-green-800 bg-green-50/60 dark:bg-green-900/20 backdrop-blur-sm shadow-lg">
                <CardContent className="p-4">
                  <div className="flex items-center space-x-2">
                    <CheckCircle className="w-5 h-5 text-green-600 dark:text-green-400" />
                    <span className="text-sm font-medium text-green-800 dark:text-green-200">Processing Complete</span>
                  </div>
                  <p className="text-sm text-green-700 dark:text-green-300 mt-1">
                    Found and sanitized {stats.totalReplacements} sensitive items in {processingTime}ms
                  </p>
                </CardContent>
              </Card>
            )}
          </div>
        </div>

        {/* Advanced Options */}
        <Card className="mt-8 bg-white/60 dark:bg-slate-800/60 backdrop-blur-sm border-slate-200/50 dark:border-slate-700/50">
          <CardContent className="p-6">
            <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-4">Advanced Options</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              <div>
                <Label className="text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">Output Format</Label>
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
                <Label className="text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">Replacement Style</Label>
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
                <Label className="text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">Sensitivity Level</Label>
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
      <footer className="bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-700 mt-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="flex flex-col md:flex-row justify-between items-center">
            <div className="mb-4 md:mb-0">
              <p className="text-sm text-slate-600 dark:text-slate-400">
                <Sparkles className="inline w-4 h-4 text-green-600 dark:text-green-400 mr-1" />
                Secure processing with zero data persistence
              </p>
            </div>
            <div className="flex items-center space-x-6 text-sm text-slate-600 dark:text-slate-400">
              <a href="#" className="hover:text-slate-900 dark:hover:text-slate-100 transition-colors">
                Documentation
              </a>
              <a href="#" className="hover:text-slate-900 dark:hover:text-slate-100 transition-colors">
                GitHub
              </a>
              <a href="#" className="hover:text-slate-900 dark:hover:text-slate-100 transition-colors">
                Report Issue
              </a>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
