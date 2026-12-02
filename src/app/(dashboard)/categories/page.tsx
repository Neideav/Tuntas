'use client';

import React, { useEffect, useState } from 'react';
import { Tags, Plus, Trash2, Folder, Edit2 } from 'lucide-react';
import api, { extractApiErrorMessage } from '@/lib/api';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { showToast } from '@/components/ui/Toast';

export default function CategoriesPage() {
  const [categories, setCategories] = useState<any[]>([]);
  const [tags, setTags] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // Category Modal
  const [isCatModalOpen, setIsCatModalOpen] = useState(false);
  const [catName, setCatName] = useState('');
  const [catColor, setCatColor] = useState('#0284c7');
  const [savingCat, setSavingCat] = useState(false);

  // Edit Category Modal
  const [editCategory, setEditCategory] = useState<any | null>(null);
  const [editCatName, setEditCatName] = useState('');
  const [editCatColor, setEditCatColor] = useState('#0284c7');
  const [savingEditCat, setSavingEditCat] = useState(false);

  // Tag Form
  const [tagName, setTagName] = useState('');
  const [tagColor, setTagColor] = useState('#3b82f6');
  const [savingTag, setSavingTag] = useState(false);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [catRes, tagRes] = await Promise.all([
        api.get('/categories'),
        api.get('/tags'),
      ]);
      if (catRes.data?.success) setCategories(catRes.data.data || []);
      if (tagRes.data?.success) setTags(tagRes.data.data || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!catName.trim()) return;

    try {
      setSavingCat(true);
      const response = await api.post('/categories', {
        name: catName,
        color: catColor,
      });
      if (response.data?.success) {
        setIsCatModalOpen(false);
        setCatName('');
        fetchData();
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new Event('tuntas:categories-changed'));
        }
      }
    } catch (err) {
      showToast(extractApiErrorMessage(err, 'Failed to create category.'), 'error');
      console.error(err);
    } finally {
      setSavingCat(false);
    }
  };

  const openEditCatModal = (cat: any) => {
    setEditCategory(cat);
    setEditCatName(cat.name);
    setEditCatColor(cat.color || '#0284c7');
  };

  const handleUpdateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editCategory || !editCatName.trim()) return;

    try {
      setSavingEditCat(true);
      const response = await api.put(`/categories/${editCategory.id}`, {
        name: editCatName,
        color: editCatColor,
      });
      if (response.data?.success) {
        setEditCategory(null);
        fetchData();
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new Event('tuntas:categories-changed'));
        }
      }
    } catch (err) {
      showToast(extractApiErrorMessage(err, 'Failed to update category.'), 'error');
      console.error(err);
    } finally {
      setSavingEditCat(false);
    }
  };

  const handleDeleteCategory = async (id: number) => {
    if (!confirm('Are you sure you want to delete this category?')) return;
    try {
      await api.delete(`/categories/${id}`);
      setCategories((prev) => prev.filter((c) => c.id !== id));
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new Event('tuntas:categories-changed'));
      }
    } catch (err) {
      showToast(extractApiErrorMessage(err, 'Failed to delete category.'), 'error');
      console.error(err);
    }
  };

  const handleCreateTag = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tagName.trim()) return;

    try {
      setSavingTag(true);
      const res = await api.post('/tags', {
        name: tagName,
        color: tagColor,
      });
      if (res.data?.success) {
        setTagName('');
        fetchData();
      }
    } catch (err) {
      showToast(extractApiErrorMessage(err, 'Failed to create tag.'), 'error');
      console.error(err);
    } finally {
      setSavingTag(false);
    }
  };

  const handleDeleteTag = async (id: number) => {
    try {
      await api.delete(`/tags/${id}`);
      setTags((prev) => prev.filter((t) => t.id !== id));
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-card p-6 rounded-2xl border border-border shadow-sm">
        <div>
          <h2 className="text-xl font-bold text-foreground tracking-tight">Categories & Tags</h2>
          <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
            Organize tasks, projects, and learning materials with division categories and custom tags.
          </p>
        </div>
        <Button
          onClick={() => setIsCatModalOpen(true)}
          leftIcon={<Plus className="h-4 w-4" />}
          className="shrink-0"
        >
          New Category
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
        {/* Categories Column */}
        <div className="bg-card rounded-2xl border border-border p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between border-b border-border pb-3">
            <div className="flex items-center gap-2">
              <Folder className="h-4 w-4 text-foreground" />
              <h3 className="text-sm font-bold text-foreground uppercase tracking-wider">
                Division Categories ({categories.length})
              </h3>
            </div>
          </div>

          {loading ? (
            <div className="py-8 text-center text-xs text-neutral-400 dark:text-neutral-500">Loading categories...</div>
          ) : categories.length === 0 ? (
            <p className="text-xs text-neutral-400 dark:text-neutral-500 py-4 italic">No categories created.</p>
          ) : (
            <div className="space-y-2">
              {categories.map((cat) => (
                <div
                  key={cat.id}
                  className="flex items-center justify-between p-3 rounded-xl border border-border hover:bg-neutral-50 dark:bg-neutral-800/30 dark:hover:bg-neutral-800/50 transition"
                >
                  <div className="flex items-center gap-3">
                    <span
                      className="h-3 w-3 rounded-full shrink-0"
                      style={{ backgroundColor: cat.color || '#0284c7' }}
                    />
                    <span className="text-xs font-bold text-foreground">{cat.name}</span>
                    {typeof cat.tasks_count === 'number' && (
                      <span className="text-[10px] font-semibold text-neutral-400 dark:text-neutral-500 dark:text-neutral-400 dark:text-neutral-500 bg-neutral-100 dark:bg-neutral-800 dark:bg-[#202020] px-1.5 py-0.5 rounded-md">
                        {cat.tasks_count} tasks
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openEditCatModal(cat)}
                      className="p-1 text-neutral-300 dark:text-neutral-600 dark:text-neutral-600 dark:text-neutral-400 hover:text-foreground transition cursor-pointer"
                      title="Edit Category"
                    >
                      <Edit2 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteCategory(cat.id)}
                      className="p-1 text-neutral-300 dark:text-neutral-600 dark:text-neutral-600 dark:text-neutral-400 hover:text-rose-500 dark:hover:text-rose-400 transition cursor-pointer"
                      title="Delete Category"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Tags Column */}
        <div className="bg-card rounded-2xl border border-border p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between border-b border-border pb-3">
            <div className="flex items-center gap-2">
              <Tags className="h-4 w-4 text-foreground" />
              <h3 className="text-sm font-bold text-foreground uppercase tracking-wider">
                Quick Tags ({tags.length})
              </h3>
            </div>
          </div>

          {/* Quick Tag Adder */}
          <form onSubmit={handleCreateTag} className="flex gap-2">
            <input
              type="text"
              placeholder="Add new tag name..."
              value={tagName}
              onChange={(e) => setTagName(e.target.value)}
              className="flex-1 h-9 px-3 rounded-xl border border-neutral-200 dark:border-neutral-800 dark:border-neutral-700 bg-white dark:bg-[#202020] text-foreground text-xs focus:border-neutral-900 dark:focus:border-white focus:outline-none placeholder:text-neutral-400 dark:text-neutral-500 dark:placeholder:text-neutral-500 dark:text-neutral-400"
            />
            <Button size="sm" loading={savingTag} type="submit">
              Add Tag
            </Button>
          </form>

          {/* Tags Chips */}
          <div className="flex flex-wrap gap-2 pt-2">
            {tags.map((tag) => (
              <span
                key={tag.id}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold bg-neutral-100 dark:bg-neutral-800 dark:bg-[#202020] text-neutral-700 dark:text-neutral-300 border border-neutral-200 dark:border-neutral-800 dark:border-neutral-700"
              >
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: tag.color || '#0284c7' }}
                />
                <span>{tag.name}</span>
                <button
                  type="button"
                  onClick={() => handleDeleteTag(tag.id)}
                  className="text-neutral-400 dark:text-neutral-500 hover:text-red-500 dark:hover:text-red-400 ml-1 cursor-pointer"
                >
                  ×
                </button>
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* CREATE CATEGORY MODAL */}
      <Modal
        isOpen={isCatModalOpen}
        onClose={() => setIsCatModalOpen(false)}
        title="Create Category"
        description="Add a division or subject grouping."
        footer={
          <>
            <Button variant="secondary" onClick={() => setIsCatModalOpen(false)}>
              Cancel
            </Button>
            <Button loading={savingCat} onClick={handleCreateCategory}>
              Create Category
            </Button>
          </>
        }
      >
        <form onSubmit={handleCreateCategory} className="space-y-4">
          <Input
            label="Category Name"
            placeholder="e.g. Administrator, Engineering, Marketing"
            value={catName}
            onChange={(e) => setCatName(e.target.value)}
            required
          />

          <div>
            <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 uppercase tracking-wider mb-1.5">
              Accent Color
            </label>
            <div className="flex items-center gap-3">
              <input
                type="color"
                value={catColor}
                onChange={(e) => setCatColor(e.target.value)}
                className="h-10 w-14 rounded-lg border border-neutral-200 dark:border-neutral-800 dark:border-neutral-700 cursor-pointer p-0.5 bg-white dark:bg-[#202020]"
              />
              <span className="text-xs font-mono text-neutral-500 dark:text-neutral-400">{catColor}</span>
            </div>
          </div>
        </form>
      </Modal>

      {/* EDIT CATEGORY MODAL */}
      {editCategory && (
        <Modal
          isOpen={!!editCategory}
          onClose={() => setEditCategory(null)}
          title="Edit Category"
          description={`Update name and accent color for "${editCategory.name}".`}
          footer={
            <>
              <Button variant="secondary" onClick={() => setEditCategory(null)}>
                Cancel
              </Button>
              <Button loading={savingEditCat} onClick={handleUpdateCategory}>
                Save Changes
              </Button>
            </>
          }
        >
          <form onSubmit={handleUpdateCategory} className="space-y-4">
            <Input
              label="Category Name"
              value={editCatName}
              onChange={(e) => setEditCatName(e.target.value)}
              required
            />

            <div>
              <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 uppercase tracking-wider mb-1.5">
                Accent Color
              </label>
              <div className="flex items-center gap-3">
                <input
                  type="color"
                  value={editCatColor}
                  onChange={(e) => setEditCatColor(e.target.value)}
                  className="h-10 w-14 rounded-lg border border-neutral-200 dark:border-neutral-800 dark:border-neutral-700 cursor-pointer p-0.5 bg-white dark:bg-[#202020]"
                />
                <span className="text-xs font-mono text-neutral-500 dark:text-neutral-400">{editCatColor}</span>
              </div>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
