import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, ArrowLeft } from 'lucide-react';
import { DashboardLayout } from '../../components/layout';
import { TaskForm } from '../../components/forms';
import { Button } from '../../components/common';
import { useAuth } from '../../hooks/useAuth';
import { taskService } from '../../services/taskService';

export default function PostTaskPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleCreateTask = async (values) => {
    setIsSubmitting(true);
    setError('');
    try {
      const created = await taskService.createTask(values, user);
      navigate('/client/tasks', {
        replace: true,
        state: { createdTaskTitle: created.title },
      });
    } catch (err) {
      setError(err.message || 'Could not create task. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <DashboardLayout
      title="Post a Task"
      subtitle="Describe your requirement clearly to attract skilled student freelancers"
      action={
        <Link to="/client/tasks">
          <Button variant="outline" size="sm" leftIcon={<ArrowLeft className="h-4 w-4" />}>
            My Tasks
          </Button>
        </Link>
      }
    >
      <div className="mx-auto max-w-3xl card-surface p-5 sm:p-8 space-y-5">
        {error && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-xl border border-rose-200 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/15 p-3.5 text-sm text-rose-700 dark:text-rose-300"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <TaskForm
          onSubmit={handleCreateTask}
          isSubmitting={isSubmitting}
          submitLabel="Publish Task"
        />
      </div>
    </DashboardLayout>
  );
}
