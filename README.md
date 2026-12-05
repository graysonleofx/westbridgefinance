# Welcome to your Lovable project

## Project info

**URL**: https://lovable.dev/projects/4e0577ab-570b-4062-9a87-776d6d601fd7

## How can I edit this code?

There are several ways of editing your application.

**Use Lovable**

Simply visit the [Lovable Project](https://lovable.dev/projects/4e0577ab-570b-4062-9a87-776d6d601fd7) and start prompting.

Changes made via Lovable will be committed automatically to this repo.

**Use your preferred IDE**

If you want to work locally using your own IDE, you can clone this repo and push changes. Pushed changes will also be reflected in Lovable.

The only requirement is having Node.js & npm installed - [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating)

Follow these steps:

```sh
# Step 1: Clone the repository using the project's Git URL.
git clone <YOUR_GIT_URL>

# Step 2: Navigate to the project directory.
cd <YOUR_PROJECT_NAME>

# Step 3: Install the necessary dependencies.
npm i

# Step 4: Start the development server with auto-reloading and an instant preview.
npm run dev
```

**Edit a file directly in GitHub**

- Navigate to the desired file(s).
- Click the "Edit" button (pencil icon) at the top right of the file view.
- Make your changes and commit the changes.

**Use GitHub Codespaces**

- Navigate to the main page of your repository.
- Click on the "Code" button (green button) near the top right.
- Select the "Codespaces" tab.
- Click on "New codespace" to launch a new Codespace environment.
- Edit files directly within the Codespace and commit and push your changes once you're done.

## What technologies are used for this project?

This project is built with:

- Vite
- TypeScript
- React
- shadcn-ui
- Tailwind CSS

## How can I deploy this project?

Simply open [Lovable](https://lovable.dev/projects/4e0577ab-570b-4062-9a87-776d6d601fd7) and click on Share -> Publish.

## Account opening emails

Use the ready-to-paste [EmailJS account-opened HTML template](./docs/emailjs-account-opened-template.html) as the template body. Set the EmailJS **To Email** field to `{{to_email}}`, the subject to **Your West Bridge Finance account is ready**, and the sender name to **West Bridge Finance**. The template body uses `{{user_name}}`, `{{user_email}}`, `{{account_number}}` (masked), `{{bank_site_url}}`, `{{login_url}}`, and `{{password_setup_url}}`.

Set `VITE_EMAILJS_TEMPLATE_ID_ACCOUNT_OPENED` alongside the existing EmailJS service ID and public key. The logo loads from `{{bank_site_url}}/westbridge-finance-wordmark.png`, so keep the logo publicly accessible at that path. The password setup URL is a one-time Supabase recovery link; add the deployed site's `/reset-password` URL to the Supabase Auth redirect URL allowlist. The email never contains a password.

## Can I connect a custom domain to my Lovable project?

Yes, you can!

To connect a domain, navigate to Project > Settings > Domains and click Connect Domain.

Read more here: [Setting up a custom domain](https://docs.lovable.dev/tips-tricks/custom-domain#step-by-step-guide)
