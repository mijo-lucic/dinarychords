using DinaryChordsMobileApp.ViewModels;
using System.ComponentModel;
using Xamarin.Forms;

namespace DinaryChordsMobileApp.Views
{
    public partial class ItemDetailPage : ContentPage
    {
        public ItemDetailPage()
        {
            InitializeComponent();
            BindingContext = new ItemDetailViewModel();
        }
    }
}