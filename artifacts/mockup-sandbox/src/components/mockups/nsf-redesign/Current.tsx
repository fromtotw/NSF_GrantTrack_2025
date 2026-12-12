import { useState } from "react";
import "./_group.css";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  RefreshCw,
  ChartBar,
  Calendar,
  Brain,
  Database,
  Bell,
  Award,
  DollarSign,
  University,
  Clock,
  Search,
  Settings,
  ChevronDown,
  ChevronUp,
  Download,
  User,
  MapPin,
  ExternalLink,
} from "lucide-react";

const SAMPLE_GRANTS = [
  {
    id: "2600006",
    title:
      "Collaborative Research: SCH: Intelligent Endoscopic Tactile Gel-Sensors for High-Resolution Visual and Physical Tissue Perception",
    abstractText:
      "Early detection of cancer is essential for improving treatment outcomes and saving lives. However, conventional endoscopic examinations primarily rely on visual images, making it difficult to detect early subsurface abnormalities...",
    awardeeCity: "WEST LAFAYETTE",
    awardeeName: "Purdue University",
    awardeeStateCode: "IN",
    date: "12/11/2026",
    startDate: "01/01/2027",
    expDate: "12/31/2030",
    fundsObligatedAmt: "281250",
    piFirstName: "Yu",
    piLastName: "She",
    category: "Computer & Information Science",
    isNew: true,
  },
  {
    id: "2617066",
    title:
      "Collaborative Research: CPS-FR: Photon-to-Action Learning for Resilient Autonomy under Poor Visibility",
    abstractText:
      "High-impact missions such as disaster response, firefighting, and search and rescue require robots to operate in low-visibility conditions, including smoke, fog, dust, and dense vegetation...",
    awardeeCity: "STONY BROOK",
    awardeeName: "SUNY at Stony Brook",
    awardeeStateCode: "NY",
    date: "12/11/2026",
    startDate: "01/01/2027",
    expDate: "12/31/2029",
    fundsObligatedAmt: "399999",
    piFirstName: "Akshat",
    piLastName: "Dave",
    category: "Computer & Information Science",
    isNew: true,
  },
  {
    id: "2706647",
    title:
      "Travel: Oregon Programming Languages Summer School - Types, Proofs, Verification, and Machine Learning",
    abstractText:
      "This award provides student travel for the 2027 Oregon Programming Languages Summer School (OPLSS) to be held at the University of Oregon. This summer school provides an important and valuable educational opportunity...",
    awardeeCity: "EUGENE",
    awardeeName: "University of Oregon Eugene",
    awardeeStateCode: "OR",
    date: "12/11/2026",
    startDate: "05/01/2027",
    expDate: "01/31/2028",
    fundsObligatedAmt: "25000",
    piFirstName: "Zena",
    piLastName: "Ariola",
    category: "Computer & Information Science",
    isNew: true,
  },
  {
    id: "2600008",
    title:
      "Collaborative Research: SCH: Intelligent Endoscopic Tactile Gel-Sensors for High-Resolution Visual and Physical Tissue Perception",
    abstractText:
      "Early detection of cancer is essential for improving treatment outcomes and saving lives. However, conventional endoscopic examinations primarily rely on visual images, making it difficult to detect early subsurface abnormalities...",
    awardeeCity: "STONY BROOK",
    awardeeName: "SUNY at Stony Brook",
    awardeeStateCode: "NY",
    date: "12/11/2026",
    startDate: "01/01/2027",
    expDate: "12/31/2030",
    fundsObligatedAmt: "281250",
    piFirstName: "Wei",
    piLastName: "Li",
    category: "Biological Sciences",
    isNew: false,
  },
];

const FUND_PROGRAMS = [
  "I-Corps",
  "IUSE",
  "Secure & Trustworthy Cyberspace",
  "SBIR Phase I",
  "Software & Hardware Foundation",
  "Robust Intelligence",
  "HCC-Human-Centered Computing",
  "Major Research Instrumentation",
];

export function Current() {
  const [programsExpanded, setProgramsExpanded] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedPrograms, setSelectedPrograms] = useState<string[]>([]);

  const toggleProgram = (p: string) => {
    setSelectedPrograms((prev) =>
      prev.includes(p) ? prev.filter((item) => item !== p) : [...prev, p]
    );
  };

  return (
    <div className="min-h-screen bg-gray-50 text-gray-900">
      {/* Header */}
      <header className="bg-white shadow-sm border-b border-gray-200 sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center space-x-4">
              <div className="flex items-center space-x-3">
                <ChartBar className="text-primary text-xl w-5 h-5" />
                <h1 className="text-xl font-semibold text-gray-900">
                  NSF Grants Tracker
                </h1>
              </div>
              <div className="hidden md:flex items-center space-x-2 bg-gray-100 px-3 py-1 rounded-full text-sm">
                <div className="w-2 h-2 bg-green-500 rounded-full" />
                <span className="text-gray-600">Live Data</span>
              </div>
            </div>

            <div className="flex items-center space-x-4">
              <Button className="flex items-center space-x-2">
                <RefreshCw className="w-4 h-4" />
                <span>Refresh Data</span>
              </Button>
              <div className="flex items-center space-x-2 text-sm text-gray-600">
                <Calendar className="w-4 h-4" />
                <span>Last updated: 30 minutes ago</span>
              </div>
              <div className="flex items-center space-x-2">
                <Button variant="outline" size="sm">
                  Sign In
                </Button>
                <Button size="sm">Pricing</Button>
              </div>
            </div>
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        {/* Navigation */}
        <nav className="flex items-center gap-2 mb-6">
          <Button className="flex items-center gap-2 h-10 bg-primary text-primary-foreground">
            <Database className="h-4 w-4" />
            <span className="font-medium">Dashboard</span>
          </Button>
          <Button variant="outline" className="flex items-center gap-2 h-10 bg-white">
            <Brain className="h-4 w-4" />
            <span className="font-medium">Demo AI Agent</span>
          </Button>
          <Button variant="outline" className="flex items-center gap-2 h-10 bg-white">
            <Bell className="h-4 w-4" />
            <span className="font-medium">My AI Tracker Agent</span>
          </Button>
        </nav>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
          <Card className="bg-white">
            <CardContent className="p-6">
              <div className="flex items-center space-x-3">
                <div className="p-2 bg-blue-100 rounded-lg">
                  <Award className="text-primary w-5 h-5" />
                </div>
                <div>
                  <p className="text-sm text-gray-600">Total Grants</p>
                  <p className="text-2xl font-semibold text-gray-900">37,625</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-white">
            <CardContent className="p-6">
              <div className="flex items-center space-x-3">
                <div className="p-2 bg-green-100 rounded-lg">
                  <DollarSign className="text-green-600 w-5 h-5" />
                </div>
                <div>
                  <p className="text-sm text-gray-600">Total Funding</p>
                  <p className="text-2xl font-semibold text-gray-900">$20145.2M</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-white">
            <CardContent className="p-6">
              <div className="flex items-center space-x-3">
                <div className="p-2 bg-purple-100 rounded-lg">
                  <University className="text-purple-600 w-5 h-5" />
                </div>
                <div>
                  <p className="text-sm text-gray-600">Institutions</p>
                  <p className="text-2xl font-semibold text-gray-900">3,485</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-white">
            <CardContent className="p-6">
              <div className="flex items-center space-x-3">
                <div className="p-2 bg-orange-100 rounded-lg">
                  <Clock className="text-orange-600 w-5 h-5" />
                </div>
                <div>
                  <p className="text-sm text-gray-600">Last Month</p>
                  <p className="text-2xl font-semibold text-gray-900">54</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Main 2-column layout */}
        <div className="flex flex-col lg:flex-row gap-6">
          {/* Filter Sidebar */}
          <Card className="w-full lg:w-80 flex-shrink-0 bg-white h-fit">
            <CardHeader className="pb-4">
              <CardTitle className="text-lg">Search & Filter</CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="space-y-3">
                <div className="relative">
                  <Search className="absolute left-3 top-3 text-gray-400 w-4 h-4" />
                  <Input
                    type="text"
                    placeholder="Search grants, investigators, institutions..."
                    className="pl-10"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                  />
                </div>
                <Button variant="link" className="text-primary text-sm p-0 h-auto">
                  <Settings className="w-4 h-4 mr-1" />
                  Advanced Search
                </Button>
              </div>

              <div className="space-y-3">
                <Label className="font-medium">Award Date Range</Label>
                <div className="space-y-2">
                  <div>
                    <Label className="text-sm text-gray-600">From</Label>
                    <Input type="date" className="text-sm mt-1" />
                  </div>
                  <div>
                    <Label className="text-sm text-gray-600">To</Label>
                    <Input type="date" className="text-sm mt-1" />
                  </div>
                </div>
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <Label className="font-medium">Fund Programs</Label>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setProgramsExpanded(!programsExpanded)}
                    className="p-0 h-auto text-gray-400"
                  >
                    {programsExpanded ? (
                      <ChevronUp className="w-4 h-4" />
                    ) : (
                      <ChevronDown className="w-4 h-4" />
                    )}
                  </Button>
                </div>
                {programsExpanded && (
                  <div className="space-y-2 max-h-48 overflow-y-auto border rounded-md p-2">
                    {FUND_PROGRAMS.map((program) => (
                      <div
                        key={program}
                        className="flex items-center space-x-2 p-1 rounded hover:bg-gray-50"
                      >
                        <Checkbox
                          id={program}
                          checked={selectedPrograms.includes(program)}
                          onCheckedChange={() => toggleProgram(program)}
                        />
                        <Label htmlFor={program} className="text-sm cursor-pointer">
                          {program}
                        </Label>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex space-x-2 pt-2">
                <Button className="flex-1">Apply Filters</Button>
                <Button variant="outline">Clear</Button>
              </div>
            </CardContent>
          </Card>

          {/* Main Content */}
          <div className="flex-1">
            <Card className="bg-white">
              <CardHeader className="border-b border-gray-200">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <h2 className="text-lg font-semibold text-gray-900">
                      Recent NSF Awards
                    </h2>
                    <p className="text-sm text-gray-600 mt-1">
                      Showing 1 to 50 of 37,625 results
                    </p>
                  </div>
                  <div className="flex items-center space-x-3">
                    <div className="flex items-center space-x-2">
                      <span className="text-sm text-gray-600">Sort by:</span>
                      <Select defaultValue="date">
                        <SelectTrigger className="w-40">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="date">Award Date</SelectItem>
                          <SelectItem value="amount">Funding Amount</SelectItem>
                          <SelectItem value="title">Title</SelectItem>
                          <SelectItem value="institution">Institution</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <Button variant="outline" className="flex items-center space-x-2">
                      <Download className="w-4 h-4" />
                      <span>Export</span>
                    </Button>
                  </div>
                </div>
              </CardHeader>

              <div className="p-4 border-b border-gray-200 bg-gray-50 flex items-center justify-between">
                <div className="flex items-center space-x-2 text-sm text-gray-600">
                  <span>Show</span>
                  <Select defaultValue="50">
                    <SelectTrigger className="w-20 bg-white">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="25">25</SelectItem>
                      <SelectItem value="50">50</SelectItem>
                      <SelectItem value="100">100</SelectItem>
                    </SelectContent>
                  </Select>
                  <span>per page</span>
                </div>
                <div className="flex items-center space-x-1">
                  <Button variant="outline" size="sm" disabled>
                    Previous
                  </Button>
                  {[1, 2, 3, 4, 5].map((n) => (
                    <Button
                      key={n}
                      variant={n === 1 ? "default" : "outline"}
                      size="sm"
                      className="w-9"
                    >
                      {n}
                    </Button>
                  ))}
                  <Button variant="outline" size="sm">
                    Next
                  </Button>
                </div>
              </div>

              <CardContent className="p-0">
                {SAMPLE_GRANTS.map((grant) => (
                  <div
                    key={grant.id}
                    className="p-6 hover:bg-gray-50 transition-colors border-b border-gray-200"
                  >
                    <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-3 mb-2">
                          <h3 className="text-lg font-medium text-gray-900">
                            {grant.title}
                          </h3>
                          {grant.isNew && (
                            <Badge className="bg-blue-100 text-primary hover:bg-blue-100">
                              New
                            </Badge>
                          )}
                        </div>
                        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-sm text-gray-600 mb-3">
                          <div className="flex items-center space-x-1">
                            <User className="w-4 h-4" />
                            <span>
                              {grant.piFirstName} {grant.piLastName}
                            </span>
                          </div>
                          <div className="flex items-center space-x-1">
                            <University className="w-4 h-4" />
                            <span>{grant.awardeeName}</span>
                          </div>
                          <div className="flex items-center space-x-1">
                            <MapPin className="w-4 h-4" />
                            <span>
                              {grant.awardeeCity}, {grant.awardeeStateCode}
                            </span>
                          </div>
                          <div className="flex items-center space-x-1">
                            <Calendar className="w-4 h-4" />
                            <span>Dec 11, 2026</span>
                          </div>
                        </div>
                        <p className="text-sm text-gray-700 mb-3">
                          {grant.abstractText}
                        </p>
                        <div className="flex items-center gap-3">
                          <Badge className="bg-blue-100 text-blue-800 hover:bg-blue-100">
                            {grant.category}
                          </Badge>
                          <span className="text-xs text-gray-500 font-mono">
                            Award #{grant.id}
                          </span>
                        </div>
                      </div>
                      <div className="lg:text-right flex-shrink-0">
                        <div className="text-lg font-semibold text-gray-900 mb-1">
                          ${Number(grant.fundsObligatedAmt).toLocaleString()}
                        </div>
                        <div className="text-sm text-gray-600 mb-2">4 years</div>
                        <Button size="sm" variant="outline" className="text-xs">
                          <span>View Details</span>
                          <ExternalLink className="w-3 h-3 ml-1" />
                        </Button>
                      </div>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}
