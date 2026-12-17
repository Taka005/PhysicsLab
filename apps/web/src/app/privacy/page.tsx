import { Metadata } from "next";

export const metadata: Metadata = {
  title: "プライバシーポリシー",
  description: "物理学実験を簡単にできます",
  icons: {
    icon: "/favicon.ico",
  },
  openGraph: {
    title: "プライバシーポリシー",
    description: "物理学実験を簡単にできます",
    url: "https://lab.takadev.jp/terms",
    siteName: "lab.takadev.jp",
    type: "website",
  }
};

export default function Privacy(){
  return (
    <>
      <div className="relative min-h-screen overflow-hidden flex flex-col">
        <main className="flex min-h-screen justify-center overflow-hidden px-6 py-16">
          <div className="relative w-full max-w-4xl overflow-hidden sm:px-12 sm:py-20">
            <h1 className="text-2xl md:text-4xl font-bold text-center mb-8">プライバシーポリシー</h1>
            <p className="mb-6 leading-relaxed">
              このプライバシーポリシー（以下、「本ポリシー」）は、PhysicsLab（以下、「当チーム」）が提供するサービス（以下、「本サービス」）における、ユーザーの個人情報の取扱いについて定めるものです。
            </p>
            <h2 className="text-xl font-bold mb-4 mt-8">1. データの収集・利用目的</h2>
            <div className="pl-6 space-y-2">
              <p>当チームが個人情報を収集・利用する目的は、以下のとおりです。</p>
              <div className="pl-6 space-y-1">
                <p>1. 本サービスの提供・運営のため</p>
                <p>2. ユーザーからのお問い合わせに回答するため</p>
                <p>
                  3.
                  利用規約に違反したユーザーや、不正・不当な目的でサービスを利用しようとするユーザーを特定するため
                </p>
                <p>4. 上記の利用目的に付随する目的</p>
              </div>
            </div>
            <h2 className="text-xl font-bold mb-4 mt-8">2. 利用目的の変更</h2>
            <div className="pl-6 space-y-2">
              <p>
                本チームは、利用目的が変更前と関連性を有すると合理的に認められる場合に限り、個人情報の利用目的を変更するものとします。
              </p>
              <p>
                利用目的の変更を行った場合には、変更後の目的について、本チーム所定の方法により、ユーザーに通知するものとします。
              </p>
            </div>
            <h2 className="text-xl font-bold mb-4 mt-8">3. 第三者への提供</h2>
            <div className="pl-6 space-y-2">
              <p>
                本チームは、あらかじめユーザーの同意を得ることなく、第三者に個人情報を提供することはありません。ただし、個人情報保護法、又はその他の法令で認められる場合を除きます。
              </p>
              <p>本チームは以下の場合には、個人情報の提供先は第三者に該当しないものとします。</p>
              <div className="pl-6 space-y-1">
                <p>
                  1.
                  当グループが利用目的の達成に必要な範囲内において個人情報の取扱いの全部または一部を委託する場合
                </p>
                <p>2. 合併その他の事由による事業の承継に伴って個人情報が提供される場合</p>
              </div>
            </div>
            <h2 className="text-xl font-bold mb-4 mt-8">4. 個人情報の開示</h2>
            <div className="pl-6 space-y-2">
              <p>
                本チームは、本人から個人情報の開示を求められたときは、本人に対し、遅滞なくこれを開示します。
              </p>
              <p>
                開示することにより本チームは以下の場合には、その全部または一部を開示しないこともあり、開示しない決定をした場合には、その旨を遅滞なく通知します。
              </p>
              <div className="pl-6 space-y-1">
                <p>1. 本人または第三者の生命、身体、財産その他の権利利益を害するおそれがある場合</p>
                <p>2. 本チームの業務の適正な実施に著しい支障を及ぼすおそれがある場合</p>
                <p>3. その他法令に違反することとなる場合</p>
              </div>
            </div>
            <h2 className="text-xl font-bold mb-4 mt-8">5. 個人情報の利用停止</h2>
            <div className="pl-6 space-y-2">
              <p>
                本チームは、本人から個人情報が、利用目的の範囲を超えて取り扱われているという理由、または不正の手段により取得されたものであるという理由により、その利用の停止または消去（以下、「利用停止等」）を求められた場合には、遅滞なく必要な調査を行います。
              </p>
              <p>
                上記より請求に応じる必要があると判断した場合には、遅滞なく、当該個人情報の利用停止等を行います。
              </p>
              <p>
                上記の規定に基づき利用停止等を行った場合、または利用停止等を行わない旨の決定をしたときは、遅滞なく、これをユーザーに通知します。
              </p>
            </div>
            <h2 className="text-xl font-bold mb-4 mt-8">6. プライバシーポリシーの変更</h2>
            <div className="pl-6 space-y-2">
              <p>
                本チームは以下の場合には、ユーザーの個別の同意を要せず、本ポリシーを変更することができるものとします。
              </p>
              <div className="pl-6 space-y-1">
                <p>1. 本ポリシーの変更がユーザーの一般の利益に適合するとき。</p>
                <p>
                  2.
                  本ポリシーの変更が本サービス利用契約の目的に反せず、かつ、変更の必要性、変更後の内容の相当性その他の変更に係る事情に照らして合理的なものであるとき。
                </p>
              </div>
              <p>
                本チームはユーザーに対し、前項による本ポリシーの変更にあたり、事前に、本ポリシーを変更する旨及び変更後の本ポリシーの内容並びにその効力発生時期を通知します。
              </p>
            </div>
          </div>
        </main>
      </div>
    </>
  );
}