import { BookOpen, Github, Twitter } from "lucide-react";
import Link from "next/link";

export function Footer() {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="border-t border-border bg-background py-12">
      <div className="mx-auto max-w-container px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-8">
          {/* Top section: Logo and tagline */}
          <div className="flex flex-col items-center justify-between gap-4 md:flex-row">
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-stellar-purple">
                <BookOpen className="h-5 w-5 text-white" />
              </div>
              <span className="text-lg font-bold text-gray-900 dark:text-gray-100">
                ChainLearn
              </span>
            </div>
            <p className="text-sm text-gray-500 dark:text-gray-400">
              Built on Stellar. Learn, earn, and verify.
            </p>
          </div>

          {/* Middle section: Links and social */}
          <div className="flex flex-col items-center justify-between gap-6 md:flex-row">
            {/* Legal and info links */}
            <div className="flex gap-6">
              <Link
                href="/privacy"
                className="text-sm text-gray-600 hover:text-gray-900 dark:text-gray-400 dark:hover:text-gray-200"
              >
                Privacy Policy
              </Link>
              <Link
                href="/terms"
                className="text-sm text-gray-600 hover:text-gray-900 dark:text-gray-400 dark:hover:text-gray-200"
              >
                Terms of Service
              </Link>
            </div>

            {/* Social media links */}
            <div className="flex gap-4">
              <a
                href="https://github.com/ChainLearnOfficial/chainlearn-frontend"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="GitHub"
                className="text-gray-600 hover:text-gray-900 dark:text-gray-400 dark:hover:text-gray-200"
              >
                <Github className="h-5 w-5" />
              </a>
              <a
                href="https://twitter.com/chainlearn"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Twitter"
                className="text-gray-600 hover:text-gray-900 dark:text-gray-400 dark:hover:text-gray-200"
              >
                <Twitter className="h-5 w-5" />
              </a>
            </div>
          </div>

          {/* Bottom section: Copyright */}
          <div className="border-t border-border pt-8 text-center">
            <p className="text-xs text-gray-500 dark:text-gray-400">
              © {currentYear} ChainLearn. All rights reserved.
            </p>
          </div>
        </div>
      </div>
    </footer>
  );
}
