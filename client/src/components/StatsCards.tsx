import { Card, CardContent } from '@/components/ui/card';
import { Award, DollarSign, University, Clock } from 'lucide-react';
import { GrantStats } from '@shared/schema';

interface StatsCardsProps {
  stats: GrantStats;
}

export default function StatsCards({ stats }: StatsCardsProps) {
  const formatCurrency = (amount: number) => {
    if (amount >= 1000000) {
      return `$${(amount / 1000000).toFixed(1)}M`;
    } else if (amount >= 1000) {
      return `$${(amount / 1000).toFixed(1)}K`;
    }
    return `$${amount.toLocaleString()}`;
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
      <Card>
        <CardContent className="p-6">
          <div className="flex items-center space-x-3">
            <div className="p-2 bg-blue-100 rounded-lg">
              <Award className="text-primary" />
            </div>
            <div>
              <p className="text-sm text-gray-600">Total Grants</p>
              <p className="text-2xl font-semibold text-gray-900">
                {stats.totalGrants.toLocaleString()}
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
      
      <Card>
        <CardContent className="p-6">
          <div className="flex items-center space-x-3">
            <div className="p-2 bg-green-100 rounded-lg">
              <DollarSign className="text-green-600" />
            </div>
            <div>
              <p className="text-sm text-gray-600">Total Funding</p>
              <p className="text-2xl font-semibold text-gray-900">
                {formatCurrency(stats.totalFunding)}
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
      
      <Card>
        <CardContent className="p-6">
          <div className="flex items-center space-x-3">
            <div className="p-2 bg-purple-100 rounded-lg">
              <University className="text-purple-600" />
            </div>
            <div>
              <p className="text-sm text-gray-600">Institutions</p>
              <p className="text-2xl font-semibold text-gray-900">
                {stats.uniqueInstitutions.toLocaleString()}
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
      
      <Card>
        <CardContent className="p-6">
          <div className="flex items-center space-x-3">
            <div className="p-2 bg-orange-100 rounded-lg">
              <Clock className="text-orange-600" />
            </div>
            <div>
              <p className="text-sm text-gray-600">Last Month</p>
              <p className="text-2xl font-semibold text-gray-900">
                {stats.newGrants.toLocaleString()}
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
