'use client';

import { useState, useEffect, FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { questionsAPI } from '@/lib/api';
import { useAuth } from '@/lib/AuthContext';
import { useWebSocket } from '@/lib/useWebSocket';
import { Question, QuestionStatus, WebSocketMessage } from '@/types';
import toast from 'react-hot-toast';
import { Send, MessageSquare, LogOut, AlertCircle, CheckCircle, Clock, TrendingUp } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';

export default function DashboardPage() {
  const router = useRouter();
  const { user, logout, token, isAdmin } = useAuth();
  const [questions, setQuestions] = useState<Question[]>([]);
  const [loading, setLoading] = useState(true);
  const [questionText, setQuestionText] = useState('');
  const [guestName, setGuestName] = useState('');
  const [answerTexts, setAnswerTexts] = useState<Record<number, string>>({});
  const [answerGuestNames, setAnswerGuestNames] = useState<Record<number, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  // Load questions
  const loadQuestions = async () => {
    try {
      const data = await questionsAPI.getAll();
      setQuestions(data);
    } catch (error: any) {
      toast.error('Failed to load questions');
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadQuestions();
  }, []);

  // WebSocket connection
  useWebSocket({
    token,
    onMessage: (message: WebSocketMessage) => {
      if (message.type === 'new_question') {
        setQuestions((prev) => [message.data, ...prev]);
        toast.success('New question posted!');
      } else if (message.type === 'new_answer') {
        setQuestions((prev) =>
          prev.map((q) =>
            q.question_id === message.data.question_id
              ? { ...q, answers: [...q.answers, message.data] }
              : q
          )
        );
      } else if (message.type === 'status_update') {
        setQuestions((prev) =>
          prev.map((q) =>
            q.question_id === message.data.question_id
              ? { ...q, status: message.data.status }
              : q
          )
        );
      } else if (message.type === 'admin_notification' && isAdmin) {
        toast(message.message || 'New admin notification', {
          icon: '🔔',
          duration: 4000,
        });
      }
    },
  });

  const handleSubmitQuestion = async (e: FormEvent) => {
    e.preventDefault();
    setError('');

    if (!questionText.trim()) {
      setError('Question cannot be empty');
      return;
    }

    if (questionText.trim().length < 5) {
      setError('Question must be at least 5 characters');
      return;
    }

    if (!user && !guestName.trim()) {
      setError('Please enter your name');
      return;
    }

    setSubmitting(true);

    // Using XMLHttpRequest for form validation as per requirements
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `${process.env.NEXT_PUBLIC_API_URL}/questions/`, true);
    xhr.setRequestHeader('Content-Type', 'application/json');
    
    if (token) {
      xhr.setRequestHeader('Authorization', `Bearer ${token}`);
    }

    xhr.onload = function() {
      setSubmitting(false);
      if (xhr.status === 200) {
        toast.success('Question submitted!');
        setQuestionText('');
        setGuestName('');
      } else {
        const error = JSON.parse(xhr.responseText);
        toast.error(error.detail || 'Failed to submit question');
      }
    };

    xhr.onerror = function() {
      setSubmitting(false);
      toast.error('Network error. Please try again.');
    };

    xhr.send(JSON.stringify({
      message: questionText.trim(),
      guest_name: !user ? guestName.trim() : null
    }));
  };

  const handleSubmitAnswer = async (questionId: number) => {
    const answerText = answerTexts[questionId];
    const answerGuestName = answerGuestNames[questionId];

    if (!answerText?.trim()) {
      toast.error('Answer cannot be empty');
      return;
    }

    if (!user && !answerGuestName?.trim()) {
      toast.error('Please enter your name');
      return;
    }

    try {
      await questionsAPI.addAnswer(
        questionId,
        answerText.trim(),
        !user ? answerGuestName?.trim() : undefined
      );
      setAnswerTexts((prev) => ({ ...prev, [questionId]: '' }));
      setAnswerGuestNames((prev) => ({ ...prev, [questionId]: '' }));
      toast.success('Answer posted!');
    } catch (error: any) {
      toast.error(error.response?.data?.detail || 'Failed to post answer');
    }
  };

  const handleStatusChange = async (questionId: number, status: QuestionStatus) => {
    try {
      await questionsAPI.updateStatus(questionId, status);
      toast.success('Status updated!');
    } catch (error: any) {
      toast.error(error.response?.data?.detail || 'Failed to update status');
    }
  };

  const getStatusIcon = (status: QuestionStatus) => {
    switch (status) {
      case QuestionStatus.ANSWERED:
        return <CheckCircle className="w-5 h-5 text-green-600" />;
      case QuestionStatus.ESCALATED:
        return <AlertCircle className="w-5 h-5 text-red-600" />;
      default:
        return <Clock className="w-5 h-5 text-yellow-600" />;
    }
  };

  const getStatusColor = (status: QuestionStatus) => {
    switch (status) {
      case QuestionStatus.ANSWERED:
        return 'bg-green-100 text-green-800';
      case QuestionStatus.ESCALATED:
        return 'bg-red-100 text-red-800';
      default:
        return 'bg-yellow-100 text-yellow-800';
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-lg text-gray-600">Loading questions...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-blue-50">
      {/* Header */}
      <header className="bg-white shadow-sm sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex justify-between items-center">
            <div className="flex items-center space-x-3">
              <MessageSquare className="w-8 h-8 text-blue-600" />
              <div>
                <h1 className="text-2xl font-bold text-gray-900">Q&A Dashboard</h1>
                <p className="text-sm text-gray-600">Real-time question and answer forum</p>
              </div>
            </div>
            <div className="flex items-center space-x-4">
              {user ? (
                <>
                  <div className="text-right">
                    <p className="text-sm font-medium text-gray-900">{user.username}</p>
                    <p className="text-xs text-gray-600">
                      {isAdmin ? '👑 Admin' : 'User'}
                    </p>
                  </div>
                  <button
                    onClick={() => {
                      logout();
                      router.push('/login');
                    }}
                    className="flex items-center space-x-2 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition"
                  >
                    <LogOut className="w-4 h-4" />
                    <span>Logout</span>
                  </button>
                </>
              ) : (
                <>
                  <button
                    onClick={() => router.push('/login')}
                    className="px-4 py-2 text-blue-600 hover:text-blue-700 font-medium"
                  >
                    Login
                  </button>
                  <button
                    onClick={() => router.push('/register')}
                    className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition"
                  >
                    Register
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Submit Question Form */}
        <div className="bg-white rounded-2xl shadow-lg p-6 mb-8">
          <h2 className="text-xl font-semibold text-gray-900 mb-4">Ask a Question</h2>
          <form onSubmit={handleSubmitQuestion} className="space-y-4">
            {!user && (
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Your Name
                </label>
                <input
                  type="text"
                  value={guestName}
                  onChange={(e) => setGuestName(e.target.value)}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                  placeholder="Enter your name"
                />
              </div>
            )}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Your Question
              </label>
              <textarea
                value={questionText}
                onChange={(e) => setQuestionText(e.target.value)}
                rows={3}
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none resize-none"
                placeholder="What would you like to know?"
              />
              {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="flex items-center space-x-2 px-6 py-3 bg-blue-600 text-white rounded-lg font-semibold hover:bg-blue-700 transition disabled:bg-blue-300 disabled:cursor-not-allowed"
            >
              <Send className="w-5 h-5" />
              <span>{submitting ? 'Submitting...' : 'Submit Question'}</span>
            </button>
          </form>
        </div>

        {/* Questions List */}
        <div className="space-y-6">
          <h2 className="text-2xl font-bold text-gray-900">
            Recent Questions ({questions.length})
          </h2>

          {questions.length === 0 ? (
            <div className="bg-white rounded-2xl shadow-lg p-12 text-center">
              <MessageSquare className="w-16 h-16 text-gray-400 mx-auto mb-4" />
              <p className="text-gray-600 text-lg">No questions yet. Be the first to ask!</p>
            </div>
          ) : (
            questions.map((question) => (
              <div
                key={question.question_id}
                className="bg-white rounded-2xl shadow-lg p-6 hover:shadow-xl transition"
              >
                <div className="flex justify-between items-start mb-4">
                  <div className="flex-1">
                    <div className="flex items-center space-x-3 mb-2">
                      <span className="font-semibold text-gray-900">{question.author}</span>
                      <span className="text-sm text-gray-500">
                        {formatDistanceToNow(new Date(question.timestamp), { addSuffix: true })}
                      </span>
                    </div>
                    <p className="text-lg text-gray-800">{question.message}</p>
                  </div>
                  <div className="flex items-center space-x-3">
                    <span className={`flex items-center space-x-2 px-3 py-1 rounded-full text-sm font-medium ${getStatusColor(question.status)}`}>
                      {getStatusIcon(question.status)}
                      <span>{question.status}</span>
                    </span>
                  </div>
                </div>

                {/* Admin Controls */}
                {isAdmin && (
                  <div className="flex space-x-2 mb-4 pb-4 border-b">
                    <button
                      onClick={() => handleStatusChange(question.question_id, QuestionStatus.PENDING)}
                      className="px-3 py-1 bg-yellow-100 text-yellow-800 rounded-lg text-sm font-medium hover:bg-yellow-200 transition"
                    >
                      Mark Pending
                    </button>
                    <button
                      onClick={() => handleStatusChange(question.question_id, QuestionStatus.ESCALATED)}
                      className="px-3 py-1 bg-red-100 text-red-800 rounded-lg text-sm font-medium hover:bg-red-200 transition"
                    >
                      Escalate
                    </button>
                    <button
                      onClick={() => handleStatusChange(question.question_id, QuestionStatus.ANSWERED)}
                      className="px-3 py-1 bg-green-100 text-green-800 rounded-lg text-sm font-medium hover:bg-green-200 transition"
                    >
                      Mark Answered
                    </button>
                  </div>
                )}

                {/* Answers */}
                {question.answers.length > 0 && (
                  <div className="space-y-3 mb-4">
                    <h4 className="font-semibold text-gray-900">
                      Answers ({question.answers.length})
                    </h4>
                    {question.answers.map((answer) => (
                      <div key={answer.answer_id} className="bg-gray-50 rounded-lg p-4">
                        <div className="flex items-center space-x-2 mb-2">
                          <span className="text-sm font-medium text-gray-900">{answer.author}</span>
                          <span className="text-xs text-gray-500">
                            {formatDistanceToNow(new Date(answer.timestamp), { addSuffix: true })}
                          </span>
                        </div>
                        <p className="text-gray-700">{answer.message}</p>
                      </div>
                    ))}
                  </div>
                )}

                {/* Answer Form */}
                <div className="space-y-3">
                  <h4 className="font-semibold text-gray-900">Post an Answer</h4>
                  {!user && (
                    <input
                      type="text"
                      value={answerGuestNames[question.question_id] || ''}
                      onChange={(e) =>
                        setAnswerGuestNames((prev) => ({
                          ...prev,
                          [question.question_id]: e.target.value,
                        }))
                      }
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                      placeholder="Your name"
                    />
                  )}
                  <div className="flex space-x-2">
                    <input
                      type="text"
                      value={answerTexts[question.question_id] || ''}
                      onChange={(e) =>
                        setAnswerTexts((prev) => ({
                          ...prev,
                          [question.question_id]: e.target.value,
                        }))
                      }
                      className="flex-1 px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                      placeholder="Type your answer..."
                    />
                    <button
                      onClick={() => handleSubmitAnswer(question.question_id)}
                      className="px-6 py-2 bg-blue-600 text-white rounded-lg font-medium hover:bg-blue-700 transition"
                    >
                      Reply
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}