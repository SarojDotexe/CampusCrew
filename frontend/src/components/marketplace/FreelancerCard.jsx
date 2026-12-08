import React from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, GraduationCap, Star } from 'lucide-react';
import { Avatar, Badge, Button } from '../common';

/**
 * Reusable student FreelancerCard displaying verified college info, skills, rating, and completed count.
 */
export default function FreelancerCard({ freelancer }) {
  const {
    id,
    fullName,
    avatar,
    college,
    program,
    academicYear,
    skills = [],
    ratingAvg = 0,
    completedProjects = 0,
  } = freelancer;

  return (
    <article className="card-interactive flex flex-col justify-between p-5">
      <div>
        {/* Header */}
        <div className="flex items-start gap-3.5">
          <Avatar src={avatar} name={fullName} size="lg" />
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2">
              <h3 className="truncate text-base font-semibold text-navy-900">{fullName}</h3>
              <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-800 border border-amber-200">
                <Star className="h-3.5 w-3.5 fill-amber-500 text-amber-500" />
                {Number(ratingAvg).toFixed(1)}
              </span>
            </div>

            <p className="mt-1 flex items-center gap-1.5 text-xs font-medium text-navy-600">
              <GraduationCap className="h-3.5 w-3.5 shrink-0 text-brand-600" />
              <span className="truncate">{college}</span>
            </p>
            <p className="mt-0.5 truncate text-xs text-navy-500">
              {program} {academicYear ? `• ${academicYear}` : ''}
            </p>
          </div>
        </div>

        {/* Skills */}
        <div className="mt-4 flex flex-wrap gap-1.5">
          {skills.slice(0, 4).map((skill) => (
            <Badge key={skill} variant="default" size="sm">
              {skill}
            </Badge>
          ))}
        </div>
      </div>

      {/* Footer */}
      <div className="mt-5 flex items-center justify-between gap-3 border-t border-navy-100 pt-3.5">
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-navy-600">
          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          {completedProjects} completed
        </span>

        <Link to={`/freelancers/${id}`}>
          <Button variant="outline" size="sm">
            View Profile
          </Button>
        </Link>
      </div>
    </article>
  );
}
